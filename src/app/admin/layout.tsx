import { ClerkProvider } from "@clerk/nextjs";
import { getAllowedClerkOrigins } from "@/lib/clerk-origins";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider allowedRedirectOrigins={getAllowedClerkOrigins()}>
      {children}
    </ClerkProvider>
  );
}
