export function FloatingBadge() {
  return (
    <div
      className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 pointer-events-auto"
      aria-label="Gunda Digitals - Nyasha Munda"
    >
      <div className="rounded-full bg-white border border-slate-200 shadow-lg overflow-hidden">
        <img
          src="/assets/aistudio/image_2e8ca23c.png"
          alt="Gunda Digitals - Nyasha Munda"
          referrerPolicy="no-referrer"
          className="h-14 sm:h-16 md:h-[72px] w-auto block object-contain"
        />
      </div>
    </div>
  );
}
