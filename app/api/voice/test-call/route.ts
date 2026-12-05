import { currentOwner, unauthorized } from "@/lib/voice/api-auth";
import {
  placeTestCall,
  removeTestAccount,
  testCallConfig,
} from "@/lib/voice/test-call";

// Temporary: only works while VOICE_TEST_CALL_ENABLED is "true" and the test
// variables are set. GET says whether it is on, POST places the call, DELETE removes
// the temporary account row.
export async function GET() {
  const userId = await currentOwner();
  if (!userId) {
    return unauthorized();
  }
  return Response.json({ enabled: Boolean(testCallConfig()) });
}

export async function POST() {
  const userId = await currentOwner();
  if (!userId) {
    return unauthorized();
  }
  try {
    const result = await placeTestCall(userId);
    return Response.json(result, { status: 201 });
  } catch (error) {
    return Response.json(
      {
        error: error instanceof Error ? error.message : "The test call failed.",
      },
      { status: 422 }
    );
  }
}

export async function DELETE() {
  const userId = await currentOwner();
  if (!userId) {
    return unauthorized();
  }
  const removed = await removeTestAccount(userId);
  return Response.json({ removed });
}
