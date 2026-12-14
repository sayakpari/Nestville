import type { ReactNode } from 'react';

/** Same purple page + white card as the Login page. */
export default function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex justify-center items-center min-h-[80vh] bg-purple-800 px-4 py-10">
      <div className="bg-white p-6 sm:p-8 rounded-lg shadow-lg w-full max-w-sm">
        <h1 className="text-2xl font-bold text-purple-800 mb-4">{title}</h1>
        {children}
      </div>
    </div>
  );
}
