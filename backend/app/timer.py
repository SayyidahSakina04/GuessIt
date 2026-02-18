import asyncio

PICK_TIMEOUT = 15
RESULTS_PAUSE = 5
EARLY_END_COUNTDOWN = 3

HINT_1_FRACTION = 0.34  # First hint at 34% of draw time
HINT_2_FRACTION = 0.67  # Second hint at 67% of draw time


async def start_pick_timer(room_code: str, on_timeout):
    try:
        await asyncio.sleep(PICK_TIMEOUT)
        await on_timeout(room_code)
    except asyncio.CancelledError:
        pass


async def start_draw_timer(room_code: str, draw_time: int, on_hint_1, on_hint_2, on_timeout):
    try:
        t1 = max(1, int(draw_time * HINT_1_FRACTION))
        t2 = max(t1 + 1, int(draw_time * HINT_2_FRACTION))
        t3 = draw_time

        await asyncio.sleep(t1)
        await on_hint_1(room_code)

        await asyncio.sleep(t2 - t1)
        await on_hint_2(room_code)

        await asyncio.sleep(t3 - t2)
        await on_timeout(room_code)
    except asyncio.CancelledError:
        pass


async def start_turn_results_timer(room_code: str, on_timeout):
    try:
        await asyncio.sleep(RESULTS_PAUSE)
        await on_timeout(room_code)
    except asyncio.CancelledError:
        pass


async def start_early_end_countdown(room_code: str, on_done):
    try:
        await asyncio.sleep(EARLY_END_COUNTDOWN)
        await on_done(room_code)
    except asyncio.CancelledError:
        pass
