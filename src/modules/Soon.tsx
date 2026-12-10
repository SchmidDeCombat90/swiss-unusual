import { GridItem, Typography } from 'alpina-ui'
import { Section, SectionHead } from '../components/bits'

export function Soon({ id, num, title, text, surface }: { id: string; num: string; title: string; text: string; surface?: 'paper' | 'ink' }) {
  return (
    <Section id={id} surface={surface}>
      <SectionHead num={num} title={title} aside="Bientôt" />
      <GridItem small={4} medium={8} large={8}>
        <div className="soon">
          <Typography variant="lead">{text}</Typography>
        </div>
      </GridItem>
    </Section>
  )
}
