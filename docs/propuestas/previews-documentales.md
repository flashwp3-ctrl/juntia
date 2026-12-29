# Propuesta: evitar Previews de Vercel en ramas solo documentales

**Estado:** propuesta del 29 de diciembre de 2026, **sin aplicar**. Los fundadores pidieron prepararla y evaluarla antes de cambiar nada.
**Autoridad:** ninguna; manda `docs/JUNTIA_MASTER.md`. No cambia variables, protecciones ni el panel de Vercel.

## 1. Recomendación

1. Las ramas que solo cambian `.md`, `.png` o `.txt` se llaman **`claude/docs-…`**.
2. Un `vercel.json` nuevo desactiva el despliegue automático de esas ramas y de ninguna otra:

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "git": { "deploymentEnabled": { "claude/docs-*": false } }
}
```

Las ramas funcionales y `main` siguen igual: una rama que no coincide con ninguna regla se despliega
([documentación de Vercel](https://vercel.com/docs/project-configuration/git-configuration)).

**Conviene hacerlo, sin prisa.** Ahorra trabajo inútil y cola, pero no dinero ni minutos de CI. No va antes que V3, V11, #205, T092 y T094.

## 2. Por qué ocurre

Vercel despliega cada push a cualquier rama. El filtro que omite los `.md` está en `.github/workflows/ci.yml` y solo vale para GitHub Actions.
El repositorio no tiene `vercel.json`. El panel no se revisó.

## 3. Cuánto se ahorraría

Medido con la API de GitHub sobre los 99 PR creados del 29 de noviembre al 29 de diciembre de 2026:

| Medida | Valor |
| --- | --- |
| PR solo documentales | 44 de 99 |
| Commits de esos PR con estado de Vercel | 183 de 461 (**40 %**) |
| Duración, de «pendiente» a «correcto», en 40 de ellos | Mediana de 38 s; entre 27 y 222 s |
| Total estimado | Unas 2,4 horas al mes |

- La duración incluye la cola. El total extrapola esos 40 casos a los 183.
- El plan Hobby admite [un despliegue a la vez y 100 al día](https://vercel.com/docs/limits). El beneficio real es que un PR documental no haga esperar a uno
  funcional ni a producción.
- **Es el máximo posible.** Solo se logra si todas las ramas documentales usan el nombre. En ese mes lo hicieron 3 de 44; ninguna rama con código
  empezaba por `claude/docs-`.
- **No cambia** el egress de Supabase ni los minutos de GitHub Actions. No se midió el consumo del plan en el panel.

## 4. Implicaciones

| Riesgo | Tratamiento |
| --- | --- |
| Una rama `claude/docs-…` termina con código y se queda sin Preview | El código va en otra rama. El CI no depende de Vercel y corre igual |
| Una rama documental con otro nombre | Se despliega como hoy: se pierde el ahorro, no se rompe nada |
| `*` no cruza `/` | `claude/docs-a` coincide; `claude/docs-a/b`, no. Probado en local con `minimatch`, la sintaxis que cita Vercel |
| Varias reglas para una rama | Basta una en `true` para desplegar. Por eso se propone una sola |
| Ramas abiertas antes del cambio | Vercel no documenta de qué rama lee el archivo. Se supone la que recibe el push: **por comprobar** |
| Estado de Vercel en el PR | No documentado con la regla en `false`. `main` no tiene checks obligatorios, así que no bloquearía el merge |
| Merge de documentos a `main` | **Sigue desplegando producción** (decisión 31.8). La propuesta no lo toca |

## 5. Alternativas

| Opción | Por qué no |
| --- | --- |
| «Ignored Build Step» según los archivos cambiados | No depende del nombre, pero las compilaciones canceladas [siguen contando](https://vercel.com/docs/project-configuration/project-settings#ignored-build-step) para los límites. Comparar solo el último commit puede omitir cambios |
| Desactivar todos los Previews | Quita los de ramas funcionales; los fundadores lo descartaron |
| No hacer nada | Válida: hoy no hay un límite alcanzado que se conozca |

## 6. Cómo se aplicaría, si se aprueba

1. PR propio con `vercel.json` y una línea con la convención en `docs/CONVENTIONS.md`. **No es documental**: corre el CI completo.
2. No se fusiona durante una congelación de despliegues ni durante el periodo de T094.
3. Después del merge, con los pushes que ya hagan falta: una rama documental no se despliega, una funcional sí, y `main` sigue desplegando.
4. Vuelta atrás: revertir ese PR.

## 7. Decisión pendiente

- Aprobar o no la convención y el `vercel.json`, y cuándo.
