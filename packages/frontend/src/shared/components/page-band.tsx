// The navy band at the top of an Admin page, the same as on the applicants page: a title and what it says.
export function PageBand({ title, children }: { title: React.ReactNode; children: React.ReactNode }) {
  return (
    <header className="px-4 md:px-8">
      <div className="surface-tile flex flex-col gap-2 rounded-box border p-4 sm:p-5 md:p-8">
        <h1 className="text-2xl font-bold">{title}</h1>
        {children}
      </div>
    </header>
  );
}
