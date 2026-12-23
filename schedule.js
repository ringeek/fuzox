export const timeZone = "Asia/Tokyo";

const tokyoClock = new Intl.DateTimeFormat("en-CA", {
  timeZone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  weekday: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function japanTime(now = new Date()) {
  const parts = Object.fromEntries(tokyoClock.formatToParts(now).map(({ type, value }) => [type, value]));
  return {
    now,
    date: `${parts.year}-${parts.month}-${parts.day}`,
    weekday: parts.weekday.toLowerCase(),
    time: `${parts.hour}:${parts.minute}`,
  };
}

export function shiftForDate(member, day) {
  const override = member.schedule.dates ?? {};
  if (Object.hasOwn(override, day.date)) return override[day.date];
  return member.schedule.weekly?.[day.weekday] ?? null;
}

export function shiftStatus(shift, time) {
  if (time >= shift.end) return { key: "ended" };
  if (shift.status === "booked") return { key: "booked" };

  const earliest = shift.availableFrom ?? shift.start;
  if (time >= shift.start && time < earliest && shift.status === "withGuest") {
    return { key: "withGuest" };
  }
  if (time < earliest) return { key: "availableFrom", time: earliest };
  return { key: "available" };
}

export function nextDates(day, count = 7) {
  return Array.from({ length: count }, (_, offset) => {
    const date = new Date(`${day.date}T12:00:00+09:00`);
    date.setUTCDate(date.getUTCDate() + offset);
    return japanTime(date);
  });
}

function minutes(time) {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
}

function openingTime(minute) {
  const hour = String(Math.floor(minute / 60)).padStart(2, "0");
  return `${hour}:${String(minute % 60).padStart(2, "0")}`;
}

export function bookingTimes(member, date, today, reservations) {
  const day = nextDates(today).find((entry) => entry.date === date);
  if (!day) return [];
  const shift = shiftForDate(member, day);
  if (!shift || shift.status === "booked") return [];

  const duration = 60;
  const start = minutes(shift.availableFrom ?? shift.start);
  const earliest = day.date === today.date ? Math.max(start, minutes(today.time) + 1) : start;
  const timeSlots = [];
  const taken = reservations.filter((entry) => entry.cast === member.id && entry.date === day.date);
  for (let time = Math.ceil(earliest / 30) * 30; time + duration <= minutes(shift.end); time += 30) {
    if (taken.some((entry) => time < minutes(entry.time) + duration && minutes(entry.time) < time + duration)) continue;
    timeSlots.push(openingTime(time));
  }
  return timeSlots;
}
