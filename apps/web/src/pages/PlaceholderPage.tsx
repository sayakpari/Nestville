// Temporary page for routes whose real page lands in a later phase.
export default function PlaceholderPage({ title }: { title: string }) {
  return (
    <section className="flex min-h-[50vh] flex-col items-center justify-center bg-purple-100 px-4 text-center">
      <h1 className="text-3xl font-bold text-purple-800">{title}</h1>
      <p className="mt-2 text-gray-600">This page is being built.</p>
    </section>
  );
}
