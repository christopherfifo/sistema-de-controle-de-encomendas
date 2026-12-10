import { Prisma } from "@prisma/client";
import { db } from "@/lib/prisma";

// These helpers keep Prisma access out of screen components while preserving
// the selected relation types inferred from each query.
export function findUsuarios<T extends Prisma.UsuarioFindManyArgs>(args: Prisma.SelectSubset<T, Prisma.UsuarioFindManyArgs>) {
  return db.usuario.findMany(args);
}
export function findUnidades<T extends Prisma.UnidadeFindManyArgs>(args: Prisma.SelectSubset<T, Prisma.UnidadeFindManyArgs>) {
  return db.unidade.findMany(args);
}
export function findEncomendas<T extends Prisma.EncomendaFindManyArgs>(args: Prisma.SelectSubset<T, Prisma.EncomendaFindManyArgs>) {
  return db.encomenda.findMany(args);
}
export function findPlanos<T extends Prisma.PlanoFindManyArgs>(args: Prisma.SelectSubset<T, Prisma.PlanoFindManyArgs>) {
  return db.plano.findMany(args);
}
export function findCondominio<T extends Prisma.CondominioFindUniqueArgs>(args: Prisma.SelectSubset<T, Prisma.CondominioFindUniqueArgs>) {
  return db.condominio.findUnique(args);
}
