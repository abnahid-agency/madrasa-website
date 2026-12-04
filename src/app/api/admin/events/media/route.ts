function removedEndpoint() {
  return Response.json(
    { error: "ইভেন্টের ছবি এখন পোস্ট সম্পাদনা থেকে ImageKit-এ আপলোড করুন।" },
    { status: 410 }
  )
}

export async function GET() {
  return removedEndpoint()
}

export async function POST() {
  return removedEndpoint()
}
