from src.geometry import angle_from_normalized
import cv2
import time
import mediapipe as mp
from mediapipe.tasks import python
from mediapipe.tasks.python import vision
import json

def main()
    base_options = python.BaseOptions(model_asset_path="hand_landmarker.task")
    options = vision.HandLandmarkerOptions(base_options=base_options, running_mode=vision.RunningMode.VIDEO, num_hands=1)
    detector = vision.HandLandmarker.create_from_options(options)
    cap = cv2.VideoCapture(0)
    
    if not cap.isOpened():
        print(f"Error, Camera is not working")
        detector.close()
        return

    current_angle = None
    last_timestamp_ms = -1


    while True:
        ret, frame = cap.read()

        if not ret:
            break
        
        current_angle = None
        frame = cv2.flip(frame, 1)
        rgb_frame = cv2.cvtColor(frame,cv2.COLOR_BGR2RGB)
        mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb_frame)
        ts = time.monotonic_ns() // 1_000_000
        
        if ts <= last_timestamp_ms:
            ts = last_timestamp_ms + 1
        
        last_timestamp_ms = ts
        result = detector.detect_for_video(mp_image, ts)
        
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
                angle = angle_from_normalized(
                    (mcp.x, mcp.y),
                    (pip.x, pip.y),
                    (dip.x, dip.y),
                    w,
                    h,
                )

                current_angle = angle

                if angle is not None:
                    cv2.putText(frame, f"{int(angle)} Degrees", (50, 50), cv2.FONT_HERSHEY_SIMPLEX, 1, (0, 255, 0), 2)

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

if __name__ == "__main__":
    main()



