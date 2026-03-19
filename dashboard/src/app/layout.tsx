export const metadata = {
  title: "BOE Monitoring Dashboard",
  description: "Regulatory impact monitoring for gestorías",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
