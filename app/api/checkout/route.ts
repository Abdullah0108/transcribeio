export async function POST() {
  return Response.json({ error: "Checkout is coming soon." }, { status: 503 });
}
