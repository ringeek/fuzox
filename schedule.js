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

export function bookingEnd(today) {
  const [year, month, day] = today.date.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, month + 2, 0)).getUTCDate();
  return new Date(Date.UTC(year, month + 1, Math.min(day, lastDay))).toISOString().slice(0, 10);
}

export function bookingSlots(member, date, today, reservations) {
  if (!date || date < today.date || date > bookingEnd(today)) return [];
  const time = new Date(`${date}T12:00:00+09:00`);
  if (Number.isNaN(time.getTime())) return [];
  const day = japanTime(time);
  if (day.date !== date) return [];
  const shift = shiftForDate(member, day);
  if (!shift) return [];

  const duration = 60;
  const start = minutes(shift.start);
  const open = minutes(shift.availableFrom ?? shift.start);
  const earliest = day.date === today.date ? Math.max(open, minutes(today.time) + 1) : open;
  const timeSlots = [];
  const taken = reservations.filter((entry) => entry.cast === member.id && entry.date === day.date)
    .map((entry) => minutes(entry.time));
  for (let time = Math.ceil(start / 30) * 30; time + duration <= minutes(shift.end); time += 30) {
    const overlaps = taken.some((existing) => time < existing + duration && existing < time + duration);
    timeSlots.push({ time: openingTime(time), available: shift.status !== "booked" && time >= earliest && !overlaps });
  }
  return timeSlots;
}

export function bookingTimes(member, date, today, reservations) {
  return bookingSlots(member, date, today, reservations).filter((slot) => slot.available).map((slot) => slot.time);
}
