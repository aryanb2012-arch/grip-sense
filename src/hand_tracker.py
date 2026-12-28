import math
import cv2
import time
import mediapipe as mp
from mediapipe.tasks import python
from mediapipe.tasks.python import vision
import json


def angle_2d(a, b, c):
    ba = (a[0]-b[0], a[1]-b[1])
    bc = (c[0]-b[0], c[1]-b[1])
    dot_product = (ba[0]*bc[0]) + (ba[1]*bc[1])
    len_ba= math.sqrt(ba[0]**2 + ba[1]**2 )
    len_bc= math.sqrt(bc[0]**2 + bc[1]**2 )
    # 4. Return math.degrees(math.acos(...))
    cos_ang = dot_product/(len_ba * len_bc)
    cos_ang = max(-1.0, min(1.0, cos_ang))
    deg = math.degrees(math.acos(cos_ang))
    return deg

base_options = python.BaseOptions(model_asset_path="hand_landmarker.task")
options = vision.HandLandmarkerOptions(base_options=base_options, running_mode=vision.RunningMode.VIDEO, num_hands=1)
detector = vision.HandLandmarker.create_from_options(options)
cap = cv2.VideoCapture(0)
current_angle = None
while True:
    ret, frame = cap.read()
    frame = cv2.flip(frame, 1)
    if not ret:
        break
    rgb_frame = cv2.cvtColor(frame,cv2.COLOR_BGR2RGB)
    mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_frame)
    timestamp_ms = int(time.time() * 1000)
    result = detector.detect_for_video(mp_image, timestamp_ms)
    if result.hand_landmarks:
        h, w, _ = frame.shape
        for hand in result.hand_landmarks:
            for lm in hand:
                cx = int(lm.x * w)
                cy = int(lm.y * h)
                cv2.circle(frame, (cx, cy), 5, (0, 255, 0), -1)
            mcp = hand[5]
            pip = hand[6]
            dip = hand[7]
            mcp_px = (mcp.x * w, mcp.y * h)
            dip_px = (dip.x * w, dip.y * h)
            pip_px = (pip.x * w, pip.y * h)
            angle = angle_2d(mcp_px, pip_px, dip_px)
            current_angle = angle
            cv2.putText(frame, f"{int(angle)} Degrees", (50,50), cv2.FONT_HERSHEY_SIMPLEX, 1, (0, 255, 0), 2) 
    cv2.imshow("grip-sense", frame)
    key = cv2.waitKey(1) & 0xFF
    if key == ord("q"):
        break
    elif key == ord("s"):
        if current_angle != None:
            data = {
                "index_pip_angle": round(current_angle, 2),
                "index_pip_flexion": round(180 - current_angle, 2)
            }
            with open("grip_data.json", "w") as f:
                json.dump(data, f, indent=4)
                print("Saved grip_data.json!")
cap.release()
cv2.destroyAllWindows()
detector.close()
#print(f"{angle_2d((0, 0), (1, 0), (2, 0))} Degrees")


