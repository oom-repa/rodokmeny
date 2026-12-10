import Link from "next/link";
import { TreeView } from "@/components/tree-view";
import { requireUser } from "@/lib/auth";
import { portraitUrls } from "@/lib/data";
import { lifeYears } from "@/lib/dates";
import { fullName } from "@/lib/family";
import { KINDS, prepareTree, type TreeParams } from "@/lib/tree";
import { renderTreeSvg } from "@/lib/tree-svg";

export default async function TreePage({ searchParams }: { searchParams: Promise<TreeParams> }) {
  const params = await searchParams;
  const user = await requireUser();
  const tree = await prepareTree(user.id, params);
  if (!tree) {
    return (
      <div className="card text-center">
        Strom je prázdný –{" "}
        <Link href="/osoby/nova" className="link">
          založte první osobu
        </Link>
        .
      </div>
    );
  }
  const { family, kind, generations, root, layout, title } = tree;
  const portraits = await portraitUrls(user.id, new Set(layout.cards.map((c) => c.id)));
  const { svg, width, height } = renderTreeSvg(layout, family, { portraits });
  const names = Object.fromEntries(family.persons.map((p) => [p.id, fullName(p)]));
  const persons = [...family.persons].sort((a, b) => fullName(a).localeCompare(fullName(b), "cs"));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <h1 className="mr-auto">{title}</h1>
        <form className="flex flex-wrap items-end gap-2">
          <label>
            <span className="label">Osoba</span>
            <select name="osoba" defaultValue={root.id} className="input">
              {persons.map((p) => (
                <option key={p.id} value={p.id}>
                  {fullName(p)} {lifeYears(p)}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="label">Strom</span>
            <select name="typ" defaultValue={kind} className="input">
              {Object.entries(KINDS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          {kind !== "rodina" && (
            <label>
              <span className="label">Generací</span>
              <select name="gen" defaultValue={generations} className="input">
                {[3, 4, 5, 6, 7, 8].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
          )}
          <button className="btn-primary">Zobrazit</button>
        </form>
      </div>

      <TreeView svg={svg} width={width} height={height} names={names} kind={kind} generations={generations} />

      <form action="/api/export" className="card flex flex-wrap items-end gap-3" data-testid="export-form" data-feedback-ask="export">
        <input type="hidden" name="osoba" value={root.id} />
        <input type="hidden" name="typ" value={kind} />
        <input type="hidden" name="gen" value={generations} />
        <h2 className="w-full text-xl">Export (vektorové PDF / SVG)</h2>
        <label className="min-w-64 flex-1">
          <span className="label">Titulek</span>
          <input name="titulek" defaultValue={title} className="input" />
        </label>
        <label>
          <span className="label">Formát</span>
          <select name="format" defaultValue="A3" className="input">
            <option>A4</option>
            <option>A3</option>
            <option>A2</option>
          </select>
        </label>
        <label>
          <span className="label">Orientace</span>
          <select name="orientace" defaultValue="na-sirku" className="input">
            <option value="na-sirku">na šířku</option>
            <option value="na-vysku">na výšku</option>
          </select>
        </label>
        <label className="flex items-center gap-2 pb-2 text-sm">
          <input type="checkbox" name="portrety" value="1" defaultChecked /> s portréty
        </label>
        <button name="soubor" value="pdf" className="btn-primary">
          Stáhnout PDF
        </button>
        <button name="soubor" value="svg" className="btn">
          Stáhnout SVG
        </button>
      </form>
    </div>
  );
}
