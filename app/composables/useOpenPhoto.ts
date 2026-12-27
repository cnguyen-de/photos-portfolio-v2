/** The open photo lives in the URL, so it can be shared and the back button closes it. */
export function useOpenPhoto() {
  const route = useRoute()
  const router = useRouter()
  return (photo: string, thumbnail?: HTMLElement | null) =>
    morph(() => router.push({ query: { ...route.query, photo }, hash: route.hash }), {
      from: thumbnail,
    })
}
