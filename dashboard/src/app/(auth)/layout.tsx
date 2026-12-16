export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main id="main-content" className="flex min-h-screen items-center justify-center bg-bg px-4 py-10 text-ink">
      {children}
    </main>
  )
}
