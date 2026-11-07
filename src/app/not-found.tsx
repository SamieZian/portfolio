import Link from "next/link";

export default function NotFound() {
  return (
    <main id="main" className="grid min-h-screen place-items-center px-6 text-center">
      <div>
        <p className="caps text-[10px] text-gold">404 · page not found</p>
        <h1 className="serif mt-6 text-[30vw] uppercase leading-[0.8] text-ink md:text-[18vw]">Lost.</h1>
        <p className="mt-6 text-[16px] text-ink-2">This request fell off the queue. Nothing lives at this address.</p>
        <Link href="/" className="caps mt-10 inline-flex h-11 items-center rounded-full bg-ink px-7 text-[11px] text-paper">Back to home</Link>
      </div>
    </main>
  );
}
