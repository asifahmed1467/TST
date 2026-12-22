// Per-page <head>: title, description, Open Graph, Twitter card (§12).
import { Helmet } from 'react-helmet-async';
import { club } from '@/config/club.config';

interface PageMetaProps {
  title: string;
  description: string;
  /** Route path, used for canonical + og:url, e.g. "/squad". */
  path?: string;
  image?: string;
  noindex?: boolean;
}

export function PageMeta({ title, description, path = '', image = '/og.jpg', noindex = false }: PageMetaProps) {
  const base = club.siteUrl.replace(/\/$/, '');
  const url = `${base}${path}`;
  const full = title.includes(club.name) ? title : `${title} | ${club.name}`;
  const img = /^https?:/.test(image) ? image : `${base}${image}`;
  return (
    <Helmet>
      <title>{full}</title>
      <meta name="description" content={description} />
      {noindex ? <meta name="robots" content="noindex" /> : <link rel="canonical" href={url} />}
      <meta property="og:type" content="website" />
      <meta property="og:site_name" content={club.name} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={url} />
      <meta property="og:image" content={img} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={img} />
    </Helmet>
  );
}

export default PageMeta;
