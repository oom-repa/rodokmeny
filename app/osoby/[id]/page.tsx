import Link from "next/link";
import { linkExisting, removeGodparent, removeParentLink, removePartnership, updatePartnership } from "@/app/actions";
import { PortraitUploader } from "@/components/portrait-uploader";
import { loadFamily, ownedPerson, portraitUrls, suggestions } from "@/lib/data";
import { dateInputValue, formatDate, lifeYears } from "@/lib/dates";
import { fullName, index, sortByBirth, warnings, type Person } from "@/lib/family";
import { renderMarkdown } from "@/lib/markdown";

const QUICK = [
  ["father", "otce"],
  ["mother", "matku"],
  ["sibling", "sourozence"],
  ["partner", "partnera"],
  ["child", "dítě"],
  ["godparent", "kmotra"],
] as const;

function PersonLink({ p }: { p: Person }) {
  return (
    <>
      <Link href={`/osoby/${p.id}`} className="link">
        {fullName(p)}
      </Link>{" "}
      <span className="text-sm text-stone-500 italic">{lifeYears(p)}</span>
    </>
  );
}

function Remove({ action, label = "odebrat vazbu" }: { action: () => Promise<void>; label?: string }) {
  return (
    <form action={action} className="inline">
      <button className="ml-2 text-xs text-stone-400 hover:text-red-700">{label}</button>
    </form>
  );
}

export default async function PersonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, person } = await ownedPerson(id);
  const family = await loadFamily(user.id);
  const ix = index(family);
  const [portraits, hints] = await Promise.all([portraitUrls(user.id, new Set([person.id])), suggestions(user.id)]);
  const portrait = portraits.get(person.id);

  const parentLinks = ix.parentLinks(person.id);
  const siblings = sortByBirth(
    family.persons.filter(
      (p) => p.id !== person.id && ix.parents(p.id).some((par) => parentLinks.some((l) => l.parentId === par.id)),
    ),
  );
  const partnerships = ix.partnerships(person.id);
  const childLinks = ix.childLinks(person.id);
  const godparents = family.godparents.filter((g) => g.godchildId === person.id).map((g) => ix.get(g.godparentId)!);
  const godchildren = family.godparents.filter((g) => g.godparentId === person.id).map((g) => ix.get(g.godchildId)!);
  const others = family.persons.filter((p) => p.id !== person.id);

  const fact = (label: string, value: string | null | undefined) =>
    value ? (
      <div>
        <dt className="text-sm text-stone-500">{label}</dt>
        <dd>{value}</dd>
      </div>
    ) : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start gap-6">
        <div className="w-32 shrink-0">
          {portrait ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={portrait} alt="" className="aspect-square w-32 rounded-lg border border-stone-300 object-cover" />
          ) : (
            <div className="flex aspect-square w-32 items-center justify-center rounded-lg border border-dashed border-stone-300 font-serif text-4xl text-stone-400">
              {person.givenName[0]}
              {person.surname[0]}
            </div>
          )}
          <PortraitUploader personId={person.id} />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-4xl">{fullName(person)}</h1>
          {person.birthSurname && <p className="text-stone-600">roz. {person.birthSurname}</p>}
          <dl className="mt-3 grid gap-3 sm:grid-cols-2">
            {fact(
              "Narození",
              [formatDate(person.birthDate, person.birthPrecision), person.birthPlace].filter(Boolean).join(", "),
            )}
            {fact(
              "Úmrtí",
              [formatDate(person.deathDate, person.deathPrecision), person.deathPlace].filter(Boolean).join(", "),
            )}
            {fact("Povolání", person.occupation)}
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href={`/osoby/${person.id}/upravit`} className="btn">
              Upravit
            </Link>
            <Link href={`/strom?osoba=${person.id}&typ=predci`} className="btn">
              Vývod předků
            </Link>
            <Link href={`/strom?osoba=${person.id}&typ=potomci`} className="btn">
              Rozrod potomků
            </Link>
            <Link href={`/strom?osoba=${person.id}&typ=rodina`} className="btn">
              Rodina
            </Link>
          </div>
        </div>
      </div>

      {warnings(family, person.id).map((w) => (
        <p key={w.text} className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-900">
          ⚠ {w.text}{" "}
          {w.personId && (
            <Link href={`/osoby/${w.personId}`} className="link">
              zobrazit
            </Link>
          )}
        </p>
      ))}

      <div className="card">
        <p className="mb-2 text-sm text-stone-500">Rychle přidat:</p>
        <div className="flex flex-wrap gap-2">
          {QUICK.map(([rel, label]) => (
            <Link key={rel} href={`/osoby/nova?rel=${rel}&of=${person.id}`} className="btn">
              + {label}
            </Link>
          ))}
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <section className="card space-y-2">
          <h2>Rodiče a sourozenci</h2>
          {parentLinks.length === 0 && <p className="text-sm text-stone-500">Rodiče zatím nezadáni.</p>}
          <ul>
            {parentLinks.map((l) => (
              <li key={l.parentId}>
                <PersonLink p={ix.get(l.parentId)!} />
                {l.type === "adoptive" && <span className="ml-1 text-sm text-stone-500">(adoptivní)</span>}
                <Remove action={removeParentLink.bind(null, l.parentId, person.id, person.id)} />
              </li>
            ))}
          </ul>
          {siblings.length > 0 && (
            <>
              <h3 className="pt-2 text-lg">Sourozenci</h3>
              <ul>
                {siblings.map((s) => (
                  <li key={s.id}>
                    <PersonLink p={s} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <section className="card space-y-3">
          <h2>Partneři a děti</h2>
          {partnerships.length === 0 && childLinks.length === 0 && <p className="text-sm text-stone-500">Zatím nikdo.</p>}
          {partnerships.map((ps) => {
            const partner = ix.partnerOf(ps, person.id);
            const kids = childLinks.filter((l) => l.partnershipId === ps.id || ix.parentLinks(l.childId).some((x) => x.parentId === partner.id));
            return (
              <div key={ps.id} className="border-l-2 border-amber-200 pl-3">
                <div>
                  <PersonLink p={partner} />
                  <Remove action={removePartnership.bind(null, ps.id, person.id)} label="zrušit vazbu" />
                </div>
                <p className="text-sm text-stone-600">
                  {ps.type === "marriage" ? "manželství" : "partnerství"}
                  {ps.weddingDate && `, svatba ${formatDate(ps.weddingDate, ps.weddingPrecision)}`}
                  {ps.weddingPlace && `, ${ps.weddingPlace}`}
                  {ps.divorceDate && `, rozvod ${formatDate(ps.divorceDate, ps.divorcePrecision)}`}
                </p>
                <details className="text-sm">
                  <summary className="cursor-pointer text-stone-500">upravit svatbu</summary>
                  <form action={updatePartnership.bind(null, ps.id, person.id)} className="mt-2 grid gap-2 sm:grid-cols-2">
                    <select name="partnershipType" defaultValue={ps.type} className="input">
                      <option value="marriage">manželství</option>
                      <option value="partnership">partnerství</option>
                    </select>
                    <input name="wedding" defaultValue={dateInputValue(ps.weddingDate, ps.weddingPrecision)} placeholder="Datum svatby" className="input" />
                    <input name="weddingPlace" defaultValue={ps.weddingPlace ?? ""} list="places" placeholder="Místo svatby" className="input" />
                    <input name="divorce" defaultValue={dateInputValue(ps.divorceDate, ps.divorcePrecision)} placeholder="Datum rozvodu" className="input" />
                    <button className="btn">Uložit</button>
                  </form>
                </details>
                <ul className="mt-1">
                  {kids.map((l) => (
                    <li key={l.childId}>
                      ↳ <PersonLink p={ix.get(l.childId)!} />
                      {l.type === "adoptive" && <span className="ml-1 text-sm text-stone-500">(adoptivní)</span>}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
          {(() => {
            const partnerIds = partnerships.map((ps) => ix.partnerOf(ps, person.id).id);
            const solo = childLinks.filter(
              (l) => !partnerships.some((ps) => ps.id === l.partnershipId) && !ix.parentLinks(l.childId).some((x) => partnerIds.includes(x.parentId)),
            );
            return solo.length ? (
              <ul>
                {solo.map((l) => (
                  <li key={l.childId}>
                    ↳ <PersonLink p={ix.get(l.childId)!} />
                    <Remove action={removeParentLink.bind(null, person.id, l.childId, person.id)} />
                  </li>
                ))}
              </ul>
            ) : null;
          })()}
        </section>

        <section className="card space-y-2">
          <h2>Kmotři</h2>
          {godparents.length + godchildren.length === 0 && <p className="text-sm text-stone-500">Žádní kmotři.</p>}
          <ul>
            {godparents.map((g) => (
              <li key={g.id}>
                kmotr/a: <PersonLink p={g} />
                <Remove action={removeGodparent.bind(null, g.id, person.id, person.id)} />
              </li>
            ))}
            {godchildren.map((g) => (
              <li key={g.id}>
                kmotřenec/kmotřenka: <PersonLink p={g} />
                <Remove action={removeGodparent.bind(null, person.id, g.id, person.id)} />
              </li>
            ))}
          </ul>
        </section>

        <section className="card space-y-2">
          <h2>Propojit s existující osobou</h2>
          <form action={linkExisting.bind(null, person.id)} className="grid gap-2 sm:grid-cols-[auto_1fr_auto]">
            <select name="relation" className="input">
              <option value="parent">je rodič</option>
              <option value="child">je dítě</option>
              <option value="partner">je partner/ka</option>
              <option value="godparent">je kmotr/a</option>
              <option value="godchild">je kmotřenec</option>
            </select>
            <select name="otherId" className="input" required>
              {others.map((p) => (
                <option key={p.id} value={p.id}>
                  {fullName(p)} {lifeYears(p)}
                </option>
              ))}
            </select>
            <button className="btn">Propojit</button>
          </form>
        </section>
      </div>

      {person.notes && (
        <section className="card">
          <h2>Poznámky</h2>
          <div className="prose-notes mt-2" dangerouslySetInnerHTML={{ __html: renderMarkdown(person.notes) }} />
        </section>
      )}

      <datalist id="places">
        {hints.places.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
      <p className="text-sm">
        <Link href="/" className="link">
          ← všechny osoby
        </Link>
      </p>
    </div>
  );
}
