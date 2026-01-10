import { getServerSession } from "next-auth";
import { authOptions } from "./auth";
import { prisma } from "./prisma";

export async function getCurrentUser() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) return null;

  try {
    return await prisma.user.findUnique({
      where: { email: session.user.email },
    });
  } catch (err) {
    console.warn("DB unavailable when fetching current user, returning null", err);
    return null;
  }
}

