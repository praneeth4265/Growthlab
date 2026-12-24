import { toParcels } from '@/domain/retention/parcels';

/** The day's orders as parcels. The ones that came back turn vermilion and hop out of the row. */
export function Parcels({ orders, delivered, returned, arriving }: { orders: number; delivered: number; returned: number; arriving: boolean }) {
  const { each, back } = toParcels(orders, returned);
  return (
    <div className="parcels" data-arriving={arriving} style={{ '--n': back.length } as React.CSSProperties}>
      <div aria-hidden="true">{back.map((b, i) => <i key={i} data-back={b} style={{ '--i': i } as React.CSSProperties} />)}</div>
      <p><b>{orders} {orders === 1 ? 'order' : 'orders'}.</b> {delivered} delivered, {returned} came back.{each > 1 && <small> One box is about {each} orders.</small>}</p>
    </div>
  );
}

/** How long the parcels take to land and turn, so the money can wait for them. Matches run.css. */
export const parcelTime = (orders: number, returned: number) => 350 + toParcels(orders, returned).back.length * 28 + (returned > 0 ? 550 : 250);
