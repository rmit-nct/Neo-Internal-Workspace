"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { useWhen } from "../hooks/use-when";
import { reasonIn, refusalOf, type Refusal } from "../models/problems";
import type { Slot } from "../models/schedule";
import { dayOf, isOver, mailState } from "../models/schedule-rules";
import { setRooms } from "../services/interview-service";
import { Panel } from "./panel";
import { Problem } from "./problem";
import { control } from "./slot-fields";

/**
 * One room for several slots of a day. A slot that was refused stays ticked with the reason next to it, so pressing
 * the button again tries only those.
 */
export function RoomsPanel({ day, slots, refresh, onClose, onDone, onDirty }: { day: string; slots: Slot[]; refresh: () => void; onClose: () => void; onDone: () => void; onDirty: (dirty: boolean) => void }) {
  const t = useTranslations("interviews.rooms");
  const tProblem = useTranslations("interviews.problems");
  const when = useWhen();
  const open = slots.filter((slot) => dayOf(slot) === day && !isOver(slot));
  const [room, setRoom] = useState("");
  const [ticked, setTicked] = useState(() => new Set(open.filter((slot) => !slot.room).map((slot) => slot.id)));
  const [failed, setFailed] = useState<Record<string, Refusal>>({});
  const [missing, setMissing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [refusal, setRefusal] = useState<Refusal | null>(null); // of the whole request

  const chosen = open.filter((slot) => ticked.has(slot.id));
  const toUpdate = chosen.filter((slot) => slot.booking && mailState(slot.booking) === "sent" && slot.room !== room.trim());

  function tick(ids: string[], on: boolean) {
    setTicked((current) => {
      const next = new Set(current);
      for (const id of ids) if (on) next.add(id); else next.delete(id);
      return next;
    });
  }

  async function save() {
    if (saving) return;
    if (!room.trim()) {
      setMissing(true);
      document.getElementById("rooms-room")?.focus();
      return;
    }
    setSaving(true);
    setRefusal(null);
    setFailed({});
    try {
      const results = await setRooms(chosen.map((slot) => slot.id), room.trim());
      const refused = results.filter(({ problem }) => problem !== null);
      tick(results.filter(({ problem }) => problem === null).map(({ slotId }) => slotId), false);
      setFailed(Object.fromEntries(refused.map(({ slotId, problem }) => [slotId, reasonIn(problem ?? "") ?? "failed"])));
      if (refused.length === 0) {
        toast.success(t("done", { count: chosen.length, room: room.trim() }));
        onDone();
      }
    } catch (error) {
      setRefusal(refusalOf(error));
    }
    setSaving(false);
    refresh();
  }

  return (
    <Panel
      title={t("title")}
      description={when.day(day)}
      onClose={onClose}
      onSubmit={() => void save()}
      footer={
        <>
          {toUpdate.length > 0 && <p className="text-muted-foreground">{t("needUpdate", { count: toUpdate.length })}</p>}
          <Problem refusal={refusal}>{Object.keys(failed).length > 0 && t("failed", { count: chosen.length })}</Problem>
          {chosen.length > 0 && (
            <Button type="submit" aria-busy={saving || undefined} className="self-start">
              {saving ? t("saving") : t("save", { count: chosen.length })}
            </Button>
          )}
        </>
      }
    >
      <div className="flex flex-col gap-1.5">
        <label htmlFor="rooms-room" className="self-start font-medium">{t("room")}</label>
        <Input
          id="rooms-room" name="room" autoComplete="off" maxLength={100} value={room} className={control}
          aria-invalid={missing ? true : undefined} aria-describedby={missing ? "rooms-room-error" : undefined}
          onChange={(event) => { setRoom(event.target.value); setMissing(false); onDirty(true); }}
        />
        {missing && <p id="rooms-room-error" className="text-sm text-destructive">{t("roomMissing")}</p>}
      </div>
      <fieldset className="flex min-w-0 flex-col gap-1.5">
        <legend className="mb-1.5 font-medium">{t("slots")}</legend>
        <div className="flex gap-4">
          <Button type="button" variant="link" size="sm" className="px-0" onClick={() => tick(open.map((slot) => slot.id), true)}>{t("all")}</Button>
          <Button type="button" variant="link" size="sm" className="px-0" onClick={() => tick(open.map((slot) => slot.id), false)}>{t("none")}</Button>
        </div>
        {open.map((slot) => (
          <label key={slot.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-control border bg-card px-3 py-2 hover:bg-accent has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring">
            <input
              type="checkbox" checked={ticked.has(slot.id)} onChange={(event) => tick([slot.id], event.target.checked)}
              className="size-4 shrink-0 accent-(--link) outline-none"
            />
            <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3">
              <span className="min-w-0">
                <span className="tabular font-medium">{when.times(slot)}</span>{" "}
                <span translate={slot.booking ? "no" : undefined} className="text-muted-foreground">{slot.booking?.name ?? t("nobody")}</span>
              </span>
              <span translate={slot.room ? "no" : undefined} className="text-sm break-words text-muted-foreground">{slot.room ?? t("noRoom")}</span>
              {failed[slot.id] && ticked.has(slot.id) && <span className="basis-full text-sm text-destructive">{tProblem(failed[slot.id])}</span>}
            </span>
          </label>
        ))}
      </fieldset>
    </Panel>
  );
}
