/** The open photo lives in the URL, so it can be shared and the back button closes it. */
export function useOpenPhoto() {
  const route = useRoute()
  const router = useRouter()
  return (photo: string) => router.push({ query: { ...route.query, photo } })
}
