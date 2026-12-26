export default defineEventHandler((event) => listFavourites(useDb(event), readVisitor(event)))
