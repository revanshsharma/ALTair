import cv2
import mediapipe as mp
import numpy as np
import ctypes
import math
import pyautogui
import time

# ----------------------------
# SYSTEM SETUP
# ----------------------------

screen_w, screen_h = pyautogui.size()

pyautogui.FAILSAFE = False
pyautogui.PAUSE = 0

mp_hands = mp.solutions.hands
mp_draw = mp.solutions.drawing_utils

hands = mp_hands.Hands(
    static_image_mode=False,
    max_num_hands=1,
    model_complexity=0,
    min_detection_confidence=0.6,
    min_tracking_confidence=0.6
)

cap = cv2.VideoCapture(0)
cap.set(3, 640)
cap.set(4, 480)

prev_x, prev_y = 0, 0
smoothening = 6

close_threshold = 28
release_threshold = 45

pinching = False
dragging = False
pinch_start_time = 0

right_click_cooldown = 0
three_finger_start = 0
three_finger_active = False

scroll_prev_y = None

# ----------------------------
# GESTURE DETECTION FUNCTIONS
# ----------------------------

def is_fist(lm):
    return (
        lm.landmark[8].y > lm.landmark[6].y and
        lm.landmark[12].y > lm.landmark[10].y and
        lm.landmark[16].y > lm.landmark[14].y and
        lm.landmark[20].y > lm.landmark[18].y
    )

def is_two_finger_scroll(lm):
    return (
        lm.landmark[8].y < lm.landmark[6].y and
        lm.landmark[12].y < lm.landmark[10].y and
        lm.landmark[16].y > lm.landmark[14].y and
        lm.landmark[20].y > lm.landmark[18].y
    )

def is_three_finger(lm):
    return (
        lm.landmark[8].y < lm.landmark[6].y and
        lm.landmark[12].y < lm.landmark[10].y and
        lm.landmark[16].y < lm.landmark[14].y and
        lm.landmark[20].y > lm.landmark[18].y
    )

# ----------------------------
# MAIN LOOP
# ----------------------------

while True:
    success, frame = cap.read()
    if not success:
        break

    frame = cv2.flip(frame, 1)
    h, w, _ = frame.shape

    small_frame = cv2.resize(frame, (320, 240))
    rgb = cv2.cvtColor(small_frame, cv2.COLOR_BGR2RGB)

    results = hands.process(rgb)

    mode_text = "Active"

    if results.multi_hand_landmarks:

        lm = results.multi_hand_landmarks[0]
        mp_draw.draw_landmarks(frame, lm, mp_hands.HAND_CONNECTIONS)

        # ----------------------------------
        # PRIORITY 1: FIST (HARD PAUSE)
        # ----------------------------------
        if is_fist(lm):

            mode_text = "Paused"

            if dragging:
                ctypes.windll.user32.mouse_event(4, 0, 0, 0, 0)
                dragging = False

            pinching = False
            three_finger_active = False
            scroll_prev_y = None

            cv2.putText(frame, mode_text, (20, 50),
                        cv2.FONT_HERSHEY_SIMPLEX, 1,
                        (0, 0, 255), 2)

            cv2.imshow("Atlas Gesture System", frame)
            if cv2.waitKey(1) & 0xFF == 27:
                break
            continue

        # Thumb + index
        x1 = int(lm.landmark[8].x * w)
        y1 = int(lm.landmark[8].y * h)
        x2 = int(lm.landmark[4].x * w)
        y2 = int(lm.landmark[4].y * h)

        distance = math.hypot(x2 - x1, y2 - y1)

        # ----------------------------------
        # PRIORITY 2: SCROLL
        # ----------------------------------
        if is_two_finger_scroll(lm):

            mode_text = "Scroll"

            if scroll_prev_y is not None:
                delta = scroll_prev_y - y1
                if abs(delta) > 4:
                    ctypes.windll.user32.mouse_event(
                        0x0800, 0, 0, int(delta * 6), 0
                    )

            scroll_prev_y = y1

            cv2.putText(frame, mode_text, (20, 50),
                        cv2.FONT_HERSHEY_SIMPLEX, 1,
                        (255, 255, 0), 2)

            cv2.imshow("Atlas Gesture System", frame)
            if cv2.waitKey(1) & 0xFF == 27:
                break
            continue
        else:
            scroll_prev_y = None

        # ----------------------------------
        # PRIORITY 3: RIGHT CLICK (HOLD)
        # ----------------------------------
        if is_three_finger(lm):

            if not three_finger_active:
                three_finger_start = time.time()
                three_finger_active = True

            elif time.time() - three_finger_start > 0.25:
                if time.time() > right_click_cooldown:
                    mode_text = "Right Click"
                    ctypes.windll.user32.mouse_event(0x0008, 0, 0, 0, 0)
                    ctypes.windll.user32.mouse_event(0x0010, 0, 0, 0, 0)
                    right_click_cooldown = time.time() + 1

                three_finger_active = False

            cv2.putText(frame, mode_text, (20, 50),
                        cv2.FONT_HERSHEY_SIMPLEX, 1,
                        (0, 255, 255), 2)

            cv2.imshow("Atlas Gesture System", frame)
            if cv2.waitKey(1) & 0xFF == 27:
                break
            continue
        else:
            three_finger_active = False

        # ----------------------------------
        # NORMAL CURSOR
        # ----------------------------------
        screen_x = np.interp(x1, (0, w), (0, screen_w))
        screen_y = np.interp(y1, (0, h), (0, screen_h))

        curr_x = prev_x + (screen_x - prev_x) / smoothening
        curr_y = prev_y + (screen_y - prev_y) / smoothening

        ctypes.windll.user32.SetCursorPos(int(curr_x), int(curr_y))
        prev_x, prev_y = curr_x, curr_y

        # ----------------------------------
        # PINCH (CLICK / DRAG)
        # ----------------------------------
        if distance < close_threshold and not pinching:
            pinching = True
            pinch_start_time = time.time()

        elif distance > release_threshold and pinching:

            pinch_duration = time.time() - pinch_start_time

            if dragging:
                ctypes.windll.user32.mouse_event(4, 0, 0, 0, 0)
                dragging = False
            else:
                if pinch_duration < 0.18:
                    for _ in range(2):
                        ctypes.windll.user32.mouse_event(2, 0, 0, 0, 0)
                        ctypes.windll.user32.mouse_event(4, 0, 0, 0, 0)
                        time.sleep(0.05)

            pinching = False

        if pinching and not dragging:
            if time.time() - pinch_start_time > 0.30:
                ctypes.windll.user32.mouse_event(2, 0, 0, 0, 0)
                dragging = True

        color = (0, 255, 0) if pinching else (255, 0, 0)
        cv2.line(frame, (x1, y1), (x2, y2), color, 2)

    cv2.putText(frame, mode_text, (20, 50),
                cv2.FONT_HERSHEY_SIMPLEX, 1,
                (0, 255, 255), 2)

    cv2.imshow("Atlas Gesture System", frame)

    if cv2.waitKey(1) & 0xFF == 27:
        break

cap.release()
cv2.destroyAllWindows()