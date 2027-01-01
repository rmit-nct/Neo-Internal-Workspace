"use client";

import { useTranslations } from "next-intl";
import { DoorOpen, PencilSimple } from "@phosphor-icons/react";
import { waitingEdge } from "@/shared/lib/status";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { useWhen } from "../hooks/use-when";
import type { Attendance, Slot } from "../models/schedule";
import { byDay, isBooked, isOver, problemsOf } from "../models/schedule-rules";
import { AttendanceSelect, BackupLabel, EmptySlotText, MailText, PersonName, RoomText } from "./slot-cells";

export type ScheduleListProps = {
  slots: Slot[];
  deadlinePassed: boolean;
  onOpen: (slot: Slot) => void;
  onRooms: (day: string) => void;
  onAttendance: (slot: Slot, attendance: Attendance) => Promise<boolean>;
};

/**
 * The schedule in the order of the club's old sheet: time, candidate, SID, departments, room, note, mail sent,
 * attendance. A table where there is room for it (the container is measured, not the window), cards everywhere else.
 */
export function ScheduleList(props: ScheduleListProps) {
  return (
    <div className="glass-table @container rounded-box border p-1.5 md:p-2">
      <ScheduleTable {...props} />
      <ScheduleCards {...props} />
    </div>
  );
}

function DayTitle({ day, slots, onRooms, as: Heading }: { day: string; slots: Slot[]; onRooms: (day: string) => void; as: "h2" | "span" }) {
  const t = useTranslations("interviews");
  const when = useWhen();
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-2 pt-3 pb-1">
      <div className="flex flex-wrap items-baseline gap-x-3">
        <Heading className="text-md font-semibold">{when.day(day)}</Heading>
        <span className="tabular text-sm font-normal text-muted-foreground">
          {t("dayCount", { slots: slots.length, booked: slots.filter(isBooked).length })}
        </span>
      </div>
      {slots.some((slot) => !isOver(slot)) && (
        <Button variant="ghost" size="sm" onClick={() => onRooms(day)} aria-label={t("setRoomsFor", { day: when.day(day) })}>
          <DoorOpen aria-hidden />
          {t("setRooms")}
        </Button>
      )}
    </div>
  );
}

function OpenButton({ slot, onOpen }: { slot: Slot; onOpen: (slot: Slot) => void }) {
  const t = useTranslations("interviews");
  const when = useWhen();
  return (
    <Button
      variant="ghost"
      size="sm"
      data-slot-id={slot.id}
      aria-label={t("editSlot", { slot: when.slot(slot) })}
      onClick={(event) => {
        event.stopPropagation();
        onOpen(slot);
      }}
    >
      <PencilSimple aria-hidden />
      {t("edit")}
    </Button>
  );
}

const wide = "hidden @[72rem]:table-cell"; // a column of its own only on wide screens
const narrow = "@[72rem]:hidden"; // the same thing below the name
const head = "h-9 px-3 text-left text-sm font-medium whitespace-nowrap text-muted-foreground";
const cell = "glass-row px-3 py-2 align-middle transition-colors duration-(--duration-fast) group-hover:glass-row-hover first:rounded-l-control last:rounded-r-control";

function ScheduleTable({ slots, deadlinePassed, onOpen, onRooms, onAttendance }: ScheduleListProps) {
  const t = useTranslations("interviews.columns");
  const when = useWhen();
  return (
    <table className="hidden w-full border-separate border-spacing-y-1 text-base @[54rem]:table">
      <caption className="sr-only">{t("caption")}</caption>
      <thead>
        <tr>
          <th scope="col" className={cn(head, "w-32")}>{t("time")}</th>
          <th scope="col" className={head}>{t("candidate")}</th>
          <th scope="col" className={cn(head, wide, "w-24")}>{t("sid")}</th>
          <th scope="col" className={cn(head, "w-28 @[72rem]:w-40")}>{t("departments")}</th>
          <th scope="col" className={cn(head, "w-28 @[72rem]:w-36")}>{t("room")}</th>
          <th scope="col" className={cn(head, wide)}>{t("note")}</th>
          <th scope="col" className={cn(head, "w-44")}>{t("mail")}</th>
          <th scope="col" className={cn(head, "w-40 @[72rem]:w-44")}>{t("attendance")}</th>
          <th scope="col" className={cn(head, "w-22")}><span className="sr-only">{t("actions")}</span></th>
        </tr>
      </thead>
      {byDay(slots).map(({ day, slots: list }) => (
        <tbody key={day}>
          <tr>
            <th scope="rowgroup" colSpan={9} className="text-left">
              <DayTitle day={day} slots={list} onRooms={onRooms} as="span" />
            </th>
          </tr>
          {list.map((slot) => {
            const problems = problemsOf(slot, deadlinePassed);
            return (
              <tr key={slot.id} onClick={() => onOpen(slot)} className="group cursor-pointer">
                <th scope="row" className={cn(cell, "tabular text-left font-medium whitespace-nowrap", problems.length > 0 && waitingEdge, isOver(slot) && "text-muted-foreground")}>
                  {when.times(slot)}
                </th>
                <td className={cell}>
                  <div className="flex flex-wrap items-center gap-x-2">
                    {isBooked(slot) ? <PersonName person={slot.booking} /> : <EmptySlotText slot={slot} />}
                    {slot.extra && <BackupLabel />}
                  </div>
                  {slot.booking && <span translate="no" className={cn("tabular text-sm text-muted-foreground", narrow)}>{slot.booking.sid}</span>}
                  {slot.note && <span className={cn("line-clamp-2 max-w-64 text-sm break-words text-muted-foreground", narrow)}>{slot.note}</span>}
                </td>
                <td translate="no" className={cn(cell, wide, "tabular")}>{slot.booking?.sid}</td>
                <td className={cell}>{slot.booking && when.departments(slot.booking.departments)}</td>
                <td className={cn(cell, "max-w-40")}><RoomText slot={slot} problems={problems} /></td>
                <td className={cn(cell, wide, "max-w-60")}><span title={slot.note ?? undefined} className="line-clamp-2 break-words">{slot.note}</span></td>
                <td className={cell}>{isBooked(slot) && <MailText slot={slot} problems={problems} />}</td>
                <td className={cn(cell, "py-1.5")}>{isBooked(slot) && <AttendanceSelect slot={slot} onChange={(next) => onAttendance(slot, next)} />}</td>
                <td className={cn(cell, "py-1.5 text-right")}><OpenButton slot={slot} onOpen={onOpen} /></td>
              </tr>
            );
          })}
        </tbody>
      ))}
    </table>
  );
}

function ScheduleCards({ slots, deadlinePassed, onOpen, onRooms, onAttendance }: ScheduleListProps) {
  const t = useTranslations("interviews.columns");
  const when = useWhen();
  return (
    <div className="flex flex-col gap-3 @[54rem]:hidden">
      {byDay(slots).map(({ day, slots: list }) => (
        <section key={day}>
          <DayTitle day={day} slots={list} onRooms={onRooms} as="h2" />
          <ul className="grid gap-1.5 @[40rem]:grid-cols-2">
            {list.map((slot) => {
              const problems = problemsOf(slot, deadlinePassed);
              return (
                <li key={slot.id} className={cn("glass-row flex min-w-0 flex-col gap-2 rounded-control p-3", problems.length > 0 && waitingEdge)}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <span className="flex flex-wrap items-center gap-x-2">
                        <span className={cn("tabular font-medium", isOver(slot) && "text-muted-foreground")}>{when.times(slot)}</span>
                        {slot.extra && <BackupLabel />}
                      </span>
                      {isBooked(slot) ? <PersonName person={slot.booking} /> : <EmptySlotText slot={slot} />}
                      {slot.booking && (
                        <span className="text-sm text-muted-foreground">
                          <span translate="no" className="tabular">{slot.booking.sid}</span>, {when.departments(slot.booking.departments)}
                        </span>
                      )}
                    </div>
                    <OpenButton slot={slot} onOpen={onOpen} />
                  </div>
                  {(isBooked(slot) || slot.room || slot.note) && (
                    <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-1.5">
                      {(isBooked(slot) || slot.room) && <CardLine label={t("room")}><RoomText slot={slot} problems={problems} /></CardLine>}
                      {slot.note && <CardLine label={t("note")}><span className="break-words">{slot.note}</span></CardLine>}
                      {isBooked(slot) && <CardLine label={t("mail")}><MailText slot={slot} problems={problems} /></CardLine>}
                      {isBooked(slot) && (
                        <CardLine label={t("attendance")} center><AttendanceSelect slot={slot} onChange={(next) => onAttendance(slot, next)} /></CardLine>
                      )}
                    </dl>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

function CardLine({ label, center, children }: { label: string; center?: boolean; children: React.ReactNode }) {
  return (
    <>
      <dt className={cn("text-muted-foreground", center && "self-center")}>{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </>
  );
}
