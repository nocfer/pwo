#!/usr/bin/env python3
"""Generates SQL that seeds the PWO local store with realistic data.

Used only for the UI audit: every screen needs content to expose layout bugs
(long names, many blocks, full history).
"""
import random
from datetime import datetime, timedelta

random.seed(7)
NOW = datetime(2026, 11, 4, 9, 0, 0)


def iso(dt):
    return dt.strftime("%Y-%m-%dT%H:%M:%S.") + f"{dt.microsecond // 1000:03d}Z"


def q(v):
    if v is None:
        return "NULL"
    if isinstance(v, (int, float)):
        return str(v)
    return "'" + str(v).replace("'", "''") + "'"


EXERCISES = [
    ("e-squat", "Barbell Back Squat", "strength", "barbell"),
    ("e-rdl", "Romanian Deadlift", "strength", "barbell"),
    ("e-incline", "Incline Dumbbell Bench Press", "strength", "barbell"),
    ("e-row", "Single-Arm Dumbbell Row", "strength", "barbell"),
    ("e-bss", "Bulgarian Split Squat with Dumbbells and a 2-Second Pause", "strength", "barbell"),
    ("e-bike", "Zone 2 Bike Ride", "cardio", "bicycle"),
    ("e-tread", "Treadmill Intervals", "cardio", "walk"),
    ("e-hip", "Deep Hip Flexor Stretch", "flexibility", "fitness"),
    ("e-handstand", "Handstand Practice", "skill", "fitness"),
    ("e-plank", "Weighted Plank Hold", "strength", "fitness"),
]

PROGRAMS = [
    {
        "id": "p-upper",
        "name": "Upper / Lower Strength Block (12 Weeks)",
        "description": "Four days a week. Heavy on Monday and Thursday; accessory volume on Tuesday and Friday. Deload every fourth week.",
        "warmup": 300,
        "default_rest": 120,
        "blocks": [
            ("e-squat", 5, [5, 5, 5, 5, 5], [180, 180, 180, 180], None, "Brace hard, no belt until week 6"),
            ("e-rdl", 4, 8, 120, None, None),
            ("e-incline", 4, [10, 10, 8, 8], [90, 90, 90], None, None),
            ("e-row", 3, 12, 75, None, "Per side"),
            ("e-bss", 3, [8, 8, 8], [90, 90], None, "Long set-up on the right knee"),
            ("e-plank", 3, None, 45, 60, None),
        ],
    },
    {
        "id": "p-mobility",
        "name": "Morning Mobility",
        "description": None,
        "warmup": None,
        "default_rest": 30,
        "blocks": [
            ("e-hip", 2, None, 20, 45, "Breathe out on the sink"),
            ("e-handstand", 6, None, 45, 60, None),
        ],
    },
    {
        "id": "p-cardio",
        "name": "Easy Zone 2",
        "description": "Conversational pace. Nose breathing if possible.",
        "warmup": 120,
        "default_rest": None,
        "blocks": [
            ("e-bike", 1, None, 2700, None, None),
        ],
    },
]

sql = ["PRAGMA foreign_keys = ON;", "BEGIN;"]
sql.append("DELETE FROM log_sets; DELETE FROM logs; DELETE FROM program_blocks; DELETE FROM programs; DELETE FROM exercises;")

for eid, name, cat, icon in EXERCISES:
    sql.append(
        "INSERT INTO exercises (id, name, category, icon, created_at, updated_at) VALUES ("
        + ", ".join(q(x) for x in (eid, name, cat, icon, iso(NOW - timedelta(days=90)), iso(NOW - timedelta(days=90))))
        + ");"
    )

for p in PROGRAMS:
    sql.append(
        "INSERT INTO programs (id, name, description, initial_warmup_seconds, default_rest_seconds, created_at, updated_at) VALUES ("
        + ", ".join(
            q(x)
            for x in (
                p["id"],
                p["name"],
                p["description"],
                p["warmup"],
                p["default_rest"],
                iso(NOW - timedelta(days=80)),
                iso(NOW - timedelta(days=3)),
            )
        )
        + ");"
    )
    for pos, (eid, sets, reps, rest, dur, note) in enumerate(p["blocks"]):
        import json

        reps_json = json.dumps(reps) if reps is not None else None
        rest_json = json.dumps(rest) if rest is not None else None
        sql.append(
            "INSERT INTO program_blocks (program_id, position, exercise_id, sets, target_reps, rest_between_sets, duration_seconds, note) VALUES ("
            + ", ".join(
                q(x)
                for x in (p["id"], pos, eid, sets, reps_json, rest_json, dur, note)
            )
            + ");"
        )

# --- Logs: 9 weeks of history, 3-4 sessions a week -------------------------
EX_BY_ID = {e[0]: e[1] for e in EXERCISES}
log_n = 0
day = NOW.date() - timedelta(days=62)
while day <= NOW.date() - timedelta(days=1):
    weekday = day.weekday()
    if weekday in (0, 1, 3, 4) and random.random() < 0.78:
        log_n += 1
        started = datetime(day.year, day.month, day.day, 7, 15, 0)
        duration_min = random.randint(38, 74)
        completed = started + timedelta(minutes=duration_min)
        lid = f"l-{log_n:03d}"
        prog = PROGRAMS[0] if weekday in (0, 3) else random.choice(PROGRAMS)
        sql.append(
            "INSERT INTO logs (id, program_id, program_name, started_at, completed_at) VALUES ("
            + ", ".join(q(x) for x in (lid, prog["id"], prog["name"], iso(started), iso(completed)))
            + ");"
        )
        pos = 0
        for eid, sets, reps, rest, dur, note in prog["blocks"]:
            for s in range(sets):
                pos += 1
                at = started + timedelta(minutes=4 * pos)
                if dur is not None:
                    sql.append(
                        "INSERT INTO log_sets (log_id, position, exercise_id, exercise_name, weight, reps, duration_seconds, completed_at) VALUES ("
                        + ", ".join(q(x) for x in (lid, pos, eid, EX_BY_ID[eid], None, None, dur, iso(at)))
                        + ");"
                    )
                else:
                    if isinstance(reps, list):
                        target = reps[min(s, len(reps) - 1)]
                    else:
                        target = reps or 8
                    weight = round(random.uniform(40, 145), 1)
                    sql.append(
                        "INSERT INTO log_sets (log_id, position, exercise_id, exercise_name, weight, reps, duration_seconds, completed_at) VALUES ("
                        + ", ".join(q(x) for x in (lid, pos, eid, EX_BY_ID[eid], weight, target, None, iso(at)))
                        + ");"
                    )
    day += timedelta(days=1)

sql.append("COMMIT;")
print("\n".join(sql))
