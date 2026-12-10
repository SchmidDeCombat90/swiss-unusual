import type { ReactNode } from 'react'
import { Grid, GridItem, Skeleton, Typography } from 'alpina-ui'
import type { Load } from '../lib/useLoad'

export function SectionHead({ num, title, aside }: { num: string; title: string; aside?: ReactNode }) {
  return (
    <GridItem rule="section" small={4} medium={8} large={12}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--al-space-4)', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Typography as="h2" variant="display">
          {num} {title}
        </Typography>
        {aside ? <Typography variant="caption">{aside}</Typography> : null}
      </div>
    </GridItem>
  )
}

export function Section({ id, surface, children }: { id: string; surface?: 'paper' | 'ink' | 'accent'; children: ReactNode }) {
  return (
    <Grid as="section" id={id} space="section" width="site" surface={surface} aria-labelledby={undefined}>
      {children}
    </Grid>
  )
}

/** Affiche une valeur chargée, un squelette pendant le chargement, un tiret en cas d'échec. */
export function Shown<T>({ load, children }: { load: Load<T>; children: (data: T) => ReactNode }) {
  if (load.status === 'loading') return <Skeleton variant="text" style={{ width: '6rem', height: '3rem' }} />
  if (load.status === 'error') return <span title={load.error}>—</span>
  return <>{children(load.data)}</>
}

export function Tile({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) {
  return (
    <div className="tile">
      <Typography variant="caption">{label}</Typography>
      <div className="big">{value}</div>
      {note ? <Typography variant="caption" className="muted">{note}</Typography> : null}
    </div>
  )
}
