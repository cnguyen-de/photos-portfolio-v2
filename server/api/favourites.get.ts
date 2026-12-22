export default defineEventHandler((event) => listFavourites(useDb(), readVisitor(event)))
