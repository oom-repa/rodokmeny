import { dateInputValue } from "@/lib/dates";
import type { Person } from "@/lib/family";

// Formulář osoby (nová i úprava). Příjmení a místa se našeptávají z už zadaných (datalist).

type Prefill = Partial<Pick<Person, "surname" | "sex">>;

export function PersonForm({
  action,
  person,
  prefill = {},
  suggestions,
  children,
  submitLabel = "Uložit",
}: {
  action: (form: FormData) => Promise<void>;
  person?: Person;
  prefill?: Prefill;
  suggestions: { surnames: string[]; places: string[] };
  children?: React.ReactNode; // doplňková pole (vazba při rychlém přidání)
  submitLabel?: string;
}) {
  const v = person ?? { ...prefill };
  const field = (name: string, label: string, value: string | null | undefined, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="block">
      <span className="label">{label}</span>
      <input name={name} defaultValue={value ?? ""} className="input" {...extra} />
    </label>
  );

  return (
    <form action={action} className="card space-y-4">
      <datalist id="surnames">
        {suggestions.surnames.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
      <datalist id="places">
        {suggestions.places.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>

      <div className="grid gap-4 sm:grid-cols-3">
        {field("givenName", "Jméno", person?.givenName, { required: true, autoFocus: true })}
        {field("surname", "Příjmení", v.surname, { list: "surnames" })}
        {field("birthSurname", "Rodné příjmení", person?.birthSurname, { list: "surnames", placeholder: "jen když se liší" })}
      </div>

      <fieldset className="flex gap-5 text-sm">
        <legend className="label">Pohlaví</legend>
        {[
          ["M", "muž"],
          ["F", "žena"],
          ["U", "neznámé"],
        ].map(([value, label]) => (
          <label key={value} className="flex items-center gap-1.5">
            <input type="radio" name="sex" value={value} defaultChecked={(v.sex ?? "U") === value} /> {label}
          </label>
        ))}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        {field("birth", "Narození – datum", dateInputValue(person?.birthDate ?? null, person?.birthPrecision), {
          placeholder: "14. 5. 1932, 1932 nebo cca 1932",
        })}
        {field("birthPlace", "Narození – místo", person?.birthPlace, { list: "places" })}
        {field("death", "Úmrtí – datum (u žijících prázdné)", dateInputValue(person?.deathDate ?? null, person?.deathPrecision), {
          placeholder: "prázdné = žije",
        })}
        {field("deathPlace", "Úmrtí – místo", person?.deathPlace, { list: "places" })}
      </div>

      {field("occupation", "Povolání", person?.occupation)}

      <label className="block">
        <span className="label">Poznámky (markdown)</span>
        <textarea name="notes" defaultValue={person?.notes ?? ""} rows={4} className="input font-mono" />
      </label>

      {children}

      <button className="btn-primary">{submitLabel}</button>
    </form>
  );
}
