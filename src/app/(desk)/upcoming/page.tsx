"use client";
import { useDesk } from "@/lib/store";
import { events } from "@/lib/domain";
import { useActions } from "@/components/actions";
import { EventRows } from "@/components/widgets";
import { Section } from "@/components/ui";

export default function Upcoming() {
  const { items } = useDesk();
  const act = useActions();
  return <Section eyebrow="Also on your TradeDesk calendar" title="Upcoming" action={<button className="btn btn-pri" onClick={() => act.event()}>Add event</button>}>
    <div className="panel p-2 md:p-3"><EventRows list={events(items)} /></div>
    <p className="mute mt-3">Unlock and long-term dates are worked out from your lots. Claude also puts them on your TradeDesk Google calendar every Friday evening.</p>
  </Section>;
}
