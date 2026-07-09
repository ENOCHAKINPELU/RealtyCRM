export default function Loading() {
  return (
    <div className="p-6 max-w-6xl animate-pulse">
      <div className="h-8 bg-gray-200 rounded w-48 mb-2" />
      <div className="h-4 bg-gray-100 rounded w-32 mb-6" />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="space-y-4">
          <div className="h-48 bg-gray-100 rounded-xl" />
          <div className="h-24 bg-gray-100 rounded-xl" />
        </div>
        <div className="lg:col-span-2 space-y-4">
          <div className="h-64 bg-gray-100 rounded-xl" />
        </div>
      </div>
    </div>
  );
}
