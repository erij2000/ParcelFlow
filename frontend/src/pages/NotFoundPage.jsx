import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { Card, EmptyState } from '../components/ui';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

export default function NotFoundPage() {
  useDocumentTitle('Page not found');
  return (
    <div className="page">
      <Card>
        <EmptyState icon={Compass} title="Page not found" action={<Link to="/" className="btn btn--primary">Go to dashboard</Link>}>
          This address does not exist in ParcelFlow.
        </EmptyState>
      </Card>
    </div>
  );
}
