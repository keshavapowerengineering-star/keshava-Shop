import Link from "next/link";
import { ActionForm, Submit } from "@/components/form";
import { saveOffer } from "@/app/actions/offers";
import { THEMES, offerImage, type Offer } from "@/lib/offers";

const THEME_NAME: Record<Offer["theme"], string> = { teal: "Teal", green: "Green", blue: "Blue", amber: "Amber", red: "Red", dark: "Dark" };

/** Add / edit an offer. */
export function OfferForm({ o }: { o?: Offer }) {
  return (
    <ActionForm action={saveOffer} className="scope">
      {o && <input type="hidden" name="id" value={o.id} />}
      <div className="field"><label htmlFor="ti">Title</label><input id="ti" name="title" required minLength={3} maxLength={90} defaultValue={o?.title} placeholder="Monsoon offer on Polycab house wire" /></div>
      <div className="field"><label htmlFor="su">Short line (optional)</label><input id="su" name="subtitle" maxLength={200} defaultValue={o?.subtitle} placeholder="FR and FRLS wires in 90 m coils, delivered across Odisha" /></div>
      <div className="row2">
        <div className="field"><label htmlFor="ba">Badge (optional)</label><input id="ba" name="badge" maxLength={40} defaultValue={o?.badge} placeholder="Up to 44% off list" /></div>
        <div className="field"><label htmlFor="th">Colour</label><select id="th" name="theme" defaultValue={o?.theme || "teal"}>{THEMES.map((t) => <option key={t} value={t}>{THEME_NAME[t]}</option>)}</select></div>
      </div>
      <div className="row2">
        <div className="field"><label htmlFor="li">Link (a page of the shop)</label><input id="li" name="link" required defaultValue={o?.link || "/offers"} pattern="/.*" placeholder="/cables?sub=house-wires" /></div>
        <div className="field"><label htmlFor="ct">Button text</label><input id="ct" name="cta" maxLength={30} defaultValue={o?.cta || "Shop now"} /></div>
      </div>
      <div className="row2">
        <div className="field"><label htmlFor="sd">Starts on (optional)</label><input id="sd" name="starts_on" type="date" defaultValue={o?.starts_on || ""} /></div>
        <div className="field"><label htmlFor="ed">Ends on (optional; the offer disappears after this day)</label><input id="ed" name="ends_on" type="date" defaultValue={o?.ends_on || ""} /></div>
      </div>
      <div className="field"><label htmlFor="im">Banner picture (optional; JPG, PNG or WebP, up to 2 MB; shown on the right of the banner)</label>
        {o?.image_path && <p>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={offerImage(o)} alt="" style={{ maxHeight: 90, borderRadius: 8 }} /> <label><input type="checkbox" name="image_remove" /> Remove this picture</label></p>}
        <input id="im" name="image" type="file" accept="image/jpeg,image/png,image/webp" />
        <label className="check"><input type="checkbox" name="image_rights" /> I took this picture, or the brand allows us to use it</label></div>
      <div className="row2">
        <div className="field"><label htmlFor="so">Order (lower comes first)</label><input id="so" name="sort" type="number" defaultValue={o?.sort ?? 0} /></div>
        <div className="field checks"><label className="check"><input type="checkbox" name="active" defaultChecked={o ? o.active : true} /> Switched on</label>
          <label className="check"><input type="checkbox" name="on_home" defaultChecked={o ? o.on_home : true} /> Also show on the home page</label></div>
      </div>
      <div className="hero-cta"><Submit>{o ? "Save changes" : "Add the offer"}</Submit><Link className="btn" href="/admin/offers">Cancel</Link></div>
      <p className="note">Only offer what you really give: the badge and line are shown to customers as written.</p>
    </ActionForm>
  );
}
