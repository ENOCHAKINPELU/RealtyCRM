export default function Loading() {
  return (
    <div className="p-6 space-y-6 animate-pulse">
      <div className="h-8 bg-gray-200 rounded w-48" />
      {[0, 1, 2].map((i) => (
        <div key={i} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((j) => (
            <div key={j} className="h-28 bg-gray-100 rounded-xl" />
          ))}
        </div>
      ))}
    </div>
  );
}
