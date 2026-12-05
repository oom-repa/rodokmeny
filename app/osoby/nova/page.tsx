import Link from "next/link";
import { createPerson } from "@/app/actions";
import { PersonForm } from "@/components/person-form";
import { loadFamily, ownedPerson, suggestions } from "@/lib/data";
import { requireUser } from "@/lib/auth";
import { fullName, index } from "@/lib/family";

const TITLES: Record<string, string> = {
  father: "Přidat otce",
  mother: "Přidat matku",
  sibling: "Přidat sourozence",
  partner: "Přidat partnera / partnerku",
  child: "Přidat dítě",
  godparent: "Přidat kmotra / kmotru",
};

export default async function NewPersonPage({ searchParams }: { searchParams: Promise<{ rel?: string; of?: string }> }) {
  const { rel = "", of: ofId } = await searchParams;
  const user = await requireUser();
  const of = ofId ? (await ownedPerson(ofId)).person : null;
  const family = await loadFamily(user.id);
  const ix = index(family);
  const hints = await suggestions(user.id);

  // Předvyplnění podle vazby: dítě dostane příjmení po otci, otec a sourozenec rodné příjmení osoby.
  const prefill: { surname?: string; sex?: string } = {};
  let extra: React.ReactNode = null;
  if (of) {
    const ofSurname = of.birthSurname || of.surname;
    const partnerships = ix.partnerships(of.id).map((ps) => ({ ps, partner: ix.partnerOf(ps, of.id) }));
    if (rel === "father") Object.assign(prefill, { sex: "M", surname: ofSurname });
    if (rel === "mother") prefill.sex = "F";
    if (rel === "sibling") prefill.surname = ofSurname;
    if (rel === "partner") prefill.sex = of.sex === "M" ? "F" : of.sex === "F" ? "M" : "U";
    if (rel === "child") {
      const father = of.sex === "M" ? of : partnerships.find((x) => x.partner.sex === "M")?.partner;
      prefill.surname = father?.surname ?? of.surname;
    }

    const otherParent = ix.parents(of.id)[0];
    extra = (
      <div className="space-y-3 rounded-lg bg-amber-50 p-4 text-sm">
        <input type="hidden" name="rel" value={rel} />
        <input type="hidden" name="of" value={of.id} />
        <input type="hidden" name="back" value="1" />
        {(rel === "father" || rel === "mother") && otherParent && (
          <label className="flex items-center gap-2">
            <input type="checkbox" name="marry" defaultChecked /> Rodiče byli manželé (založit manželství s {fullName(otherParent)})
          </label>
        )}
        {rel === "partner" && (
          <div className="grid gap-3 sm:grid-cols-4">
            <label>
              <span className="label">Typ</span>
              <select name="partnershipType" className="input">
                <option value="marriage">manželství</option>
                <option value="partnership">partnerství</option>
              </select>
            </label>
            <label>
              <span className="label">Datum svatby</span>
              <input name="wedding" className="input" placeholder="12. 6. 1948" />
            </label>
            <label>
              <span className="label">Místo svatby</span>
              <input name="weddingPlace" list="places" className="input" />
            </label>
            <label>
              <span className="label">Datum rozvodu</span>
              <input name="divorce" className="input" />
            </label>
          </div>
        )}
        {rel === "child" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label>
              <span className="label">Druhý rodič</span>
              <select name="partnershipId" className="input" defaultValue={partnerships[0]?.ps.id ?? ""}>
                {partnerships.map(({ ps, partner }) => (
                  <option key={ps.id} value={ps.id}>
                    {fullName(partner)} ({ps.type === "marriage" ? "manželství" : "partnerství"})
                  </option>
                ))}
                <option value="">– jen {fullName(of)} –</option>
              </select>
            </label>
            <label>
              <span className="label">Vztah</span>
              <select name="linkType" className="input">
                <option value="biological">biologické dítě</option>
                <option value="adoptive">adoptované dítě</option>
              </select>
            </label>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1>
        {TITLES[rel] ?? "Nová osoba"}
        {of && (
          <>
            {" "}
            <span className="text-stone-500">k osobě</span>{" "}
            <Link href={`/osoby/${of.id}`} className="link">
              {fullName(of)}
            </Link>
          </>
        )}
      </h1>
      <PersonForm action={createPerson} prefill={prefill} suggestions={hints} submitLabel="Založit">
        {extra}
      </PersonForm>
    </div>
  );
}
