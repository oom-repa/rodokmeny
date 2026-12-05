import { deletePerson, updatePerson } from "@/app/actions";
import { PersonForm } from "@/components/person-form";
import { ownedPerson, suggestions } from "@/lib/data";
import { fullName } from "@/lib/family";

export default async function EditPersonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, person } = await ownedPerson(id);
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1>Upravit: {fullName(person)}</h1>
      <PersonForm action={updatePerson.bind(null, person.id)} person={person} suggestions={await suggestions(user.id)} />
      <form action={deletePerson.bind(null, person.id)} className="text-right">
        <button className="btn-danger">Smazat osobu i s jejími vazbami</button>
      </form>
    </div>
  );
}
