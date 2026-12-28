from datetime import date, time

from app import clock


def test_today_is_the_local_date_all_day(set_today):
    for at in (time(0, 0), time(12), time(23, 59)):
        set_today(date(2027, 12, 31), at)
        assert clock.today() == date(2027, 12, 31)


def test_now_has_a_time_zone():
    assert clock.now().tzinfo is not None
