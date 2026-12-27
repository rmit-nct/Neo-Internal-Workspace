"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { CalendarBlank, CheckCircle } from "@phosphor-icons/react";
import { toast } from "sonner";
import { LoadError } from "@/shared/components/load-error";
import { MemberSignIn } from "@/shared/components/member-sign-in";
import { PageMessage } from "@/shared/components/page-message";
import { RoleGate } from "@/shared/components/role-gate";
import type { Staff } from "@/shared/hooks/use-staff";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";
import { AddSlotsPanel } from "../components/add-slots-panel";
import { ConfirmDialog, type Question } from "../components/confirm-dialog";
import { ConfirmationsPanel } from "../components/confirmations-panel";
import { PickSlotPanel } from "../components/pick-slot-panel";
import { RoomsPanel } from "../components/rooms-panel";
import { ScheduleBand } from "../components/schedule-band";
import { ScheduleList } from "../components/schedule-list";
import { ScheduleToolbar } from "../components/schedule-toolbar";
import { SlotPanel } from "../components/slot-panel";
import { WaitingList } from "../components/waiting-list";
import { useAddress } from "../hooks/use-address";
import { useQuickChange, useSchedule } from "../hooks/use-schedule";
import { useWhen } from "../hooks/use-when";
import type { BookedSlot, Person, Schedule, Slot } from "../models/schedule";
import { dayOf, forView, isOver, views, type ScheduleView } from "../models/schedule-rules";
import { deleteSlot, removeBooking, setAttendance } from "../services/interview-service";

// /admin/interviews (docs/spec/SPEC-interview-slots.md): the interview schedule that replaces the club's shared sheet.
export function InterviewsView() {
  const t = useTranslations("interviews");
  return (
    <RoleGate allow={["admin", "manager"]} hint={t("deniedHint")}>
      {(staff) => <Interviews staff={staff} />}
    </RoleGate>
  );
}

/** What is open on top of the page. An open slot is not in here: it lives in the address (?slot=). */
type Open =
  | { kind: "add" }
  | { kind: "rooms"; day: string }
  | { kind: "pick"; person: Person; from?: BookedSlot }
  | { kind: "send"; only?: string };

function Interviews({ staff }: { staff: Staff }) {
  const t = useTranslations("interviews");
  const { state, retry, refresh, run } = useSchedule();
  const quick = useQuickChange(run);
  const address = useAddress();
  const [open, setOpen] = useState<Open | null>(null);
  const { question, ask, closeQuestion, setDirty, unlessDirty } = useQuestions();
  const when = useWhen();
  const isAdmin = staff.role === "admin";

  const schedule = state.status === "ready" ? state.data : null;
  const slot = schedule?.slots.find(({ id }) => id === address.get("slot"));
  const close = () => { setDirty(false); setOpen(null); };
  const closeSlot = () => { setDirty(false); address.set({ slot: null }); };
  /** From the slot's panel to another one. */
  const goOn = (next: Open) => unlessDirty(() => { closeSlot(); setOpen(next); });

  // The slot in the address can be gone: deleted here, deleted by someone else, or an old link.
  const deletedHere = useRef<string | null>(null);
  const slotIsGone = schedule !== null && address.get("slot") !== null && !slot;
  useEffect(() => {
    if (!slotIsGone) return;
    if (address.get("slot") !== deletedHere.current) toast.error(t("problems.slotGone"));
    setDirty(false);
    address.set({ slot: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when it turns out to be gone
  }, [slotIsGone]);

  const askRemove = (booked: BookedSlot) =>
    ask({
      title: t("removeDialog.title", { name: booked.booking.name }),
      text: (
        <>
          <p>{t("removeDialog.what", { slot: when.slot(booked) })}</p>
          <p className="font-medium text-foreground">{t("removeDialog.tell")}</p>
        </>
      ),
      action: t("removeDialog.action"),
      onConfirm: async () => {
        const problem = await run(() => removeBooking(booked.booking.applicationId, booked.id));
        if (!problem) toast.success(t("removeDialog.done", { name: booked.booking.name }));
        return problem;
      },
    });

  const askDelete = (free: Slot) =>
    ask({
      title: t("deleteDialog.title"),
      text: <p>{t("deleteDialog.what", { slot: when.slot(free) })}</p>,
      action: t("deleteDialog.action"),
      onConfirm: async () => {
        const problem = await run(async () => {
          await deleteSlot(free.id);
          deletedHere.current = free.id; // the panel closes when the fresh schedule comes without it
        });
        if (!problem) toast.success(t("deleteDialog.done"));
        return problem;
      },
    });

  if (state.status === "error" && state.failure === "signin") return <MemberSignIn />;

  return (
    <div className="pb-12">
      <ScheduleBand schedule={schedule} isAdmin={isAdmin} onAdd={() => setOpen({ kind: "add" })} onSend={() => setOpen({ kind: "send" })} />

      <div className="mt-4 flex flex-col gap-4 px-4 md:px-8">
        {state.status === "loading" && (
          <div role="status" aria-busy="true">
            <span className="sr-only">{t("loading")}</span>
            <Skeleton aria-hidden className="h-96 rounded-box" />
          </div>
        )}
        {state.status === "error" && <LoadError failure={state.failure} onRetry={retry} />}
        {schedule && (
          <>
            <WaitingList people={schedule.waiting} deadlinePassed={schedule.deadlinePassed} onBook={(person) => setOpen({ kind: "pick", person })} />
            {schedule.slots.length === 0 ? (
              <PageMessage Icon={CalendarBlank} title={t("empty.title")} hint={t("empty.hint")}>
                <Button onClick={() => setOpen({ kind: "add" })}>{t("addSlots")}</Button>
              </PageMessage>
            ) : (
              <FilteredSchedule
                schedule={schedule}
                onOpen={({ id }) => address.set({ slot: id }, "push")}
                onRooms={(day) => setOpen({ kind: "rooms", day })}
                onAttendance={(s, next) => quick(() => setAttendance(s.booking?.applicationId ?? "", next))}
              />
            )}
          </>
        )}
      </div>

      {schedule && slot && (
        <SlotPanel
          key={slot.id}
          slot={slot}
          schedule={schedule}
          staff={staff}
          run={run}
          onClose={() => unlessDirty(closeSlot)}
          onDirty={setDirty}
          onMove={(from) => goOn({ kind: "pick", person: from.booking, from })}
          onRemove={askRemove}
          onDelete={askDelete}
          onSend={({ id }) => goOn({ kind: "send", only: id })}
        />
      )}
      {schedule && open?.kind === "add" && (
        <AddSlotsPanel day={address.get("day") ?? lastDay(schedule)} run={run} onClose={() => unlessDirty(close)} onDone={close} onDirty={setDirty} />
      )}
      {schedule && open?.kind === "rooms" && (
        <RoomsPanel day={open.day} slots={schedule.slots} refresh={refresh} onClose={() => unlessDirty(close)} onDone={close} onDirty={setDirty} />
      )}
      {schedule && open?.kind === "pick" && <PickSlotPanel person={open.person} from={open.from} slots={schedule.slots} run={run} onClose={close} />}
      {schedule && open?.kind === "send" && <ConfirmationsPanel slots={schedule.slots} only={open.only} isAdmin={isAdmin} refresh={refresh} onClose={close} />}
      {question && <ConfirmDialog question={question} onClose={closeQuestion} />}
    </div>
  );
}

/** A new slot most likely goes on the last day of the schedule, when that is still to come. */
function lastDay({ slots }: Schedule): string {
  const last = slots.at(-1);
  return last && !isOver(last) ? dayOf(last) : "";
}

/** The question on the page, and whether a panel holds something that was typed and not saved. */
function useQuestions() {
  const t = useTranslations("interviews.leave");
  const [question, setQuestion] = useState<Question | null>(null);
  const dirty = useRef(false);
  const setDirty = useCallback((next: boolean) => {
    dirty.current = next;
  }, []);

  // Closing or reloading the tab: the browser asks its own question.
  useEffect(() => {
    const onLeave = (event: BeforeUnloadEvent) => {
      if (dirty.current) event.preventDefault();
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, []);

  function unlessDirty(go: () => void) {
    if (!dirty.current) return go();
    const onConfirm = () => {
      go();
      return null;
    };
    setQuestion({ title: t("title"), text: <p>{t("text")}</p>, action: t("action"), onConfirm });
  }
  return { question, ask: setQuestion, closeQuestion: () => setQuestion(null), setDirty, unlessDirty };
}

function FilteredSchedule({ schedule, ...list }: { schedule: Schedule } & Omit<React.ComponentProps<typeof ScheduleList>, "slots" | "deadlinePassed">) {
  const t = useTranslations("interviews.filters");
  const { get, set } = useAddress();
  const days = [...new Set(schedule.slots.map(dayOf))];
  const day = days.find((key) => key === get("day")) ?? null; // a day without slots counts as no filter
  const view = views.find((key) => key === get("view")) ?? "all";
  const ofDay = day ? { ...schedule, slots: schedule.slots.filter((slot) => dayOf(slot) === day) } : schedule;
  const counts = Object.fromEntries(views.map((key) => [key, forView(ofDay, key).length])) as Record<ScheduleView, number>;
  const shown = forView(ofDay, view);

  return (
    <>
      <ScheduleToolbar
        days={days} day={day} view={view} counts={counts}
        onDay={(next) => set({ day: next })}
        onView={(next) => set({ view: next === "all" ? null : next })}
      />
      {shown.length > 0 ? (
        <ScheduleList {...list} slots={shown} deadlinePassed={schedule.deadlinePassed} />
      ) : (
        <PageMessage Icon={view === "attention" ? CheckCircle : CalendarBlank} title={t(`empty.${view}`)} hint={t(view === "attention" ? "empty.attentionHint" : "empty.hint")}>
          <Button variant="outline" onClick={() => set({ view: null, day: null })}>{t("clear")}</Button>
        </PageMessage>
      )}
    </>
  );
}
