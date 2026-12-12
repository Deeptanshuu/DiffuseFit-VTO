import "./style.css";

export const metadata = {
  title: "DiffuseFit — Virtual fitting room",
  description:
    "Compare three studio looks or try a garment on your own photo with IDM-VTON.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
