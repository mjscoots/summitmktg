import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, sortableKeyboardCoordinates, rectSortingStrategy } from '@dnd-kit/sortable';
import { SortableLinkCard } from '@/components/links/SortableLinkCard';

/**
 * One group of links with drag to reorder. Loaded only when a manager turns
 * reordering on, so dnd-kit stays out of the normal /app/links load.
 */
interface SortableLinkGroupProps {
  items: any[];
  isAdmin: boolean;
  onEdit: (link: any) => void;
  onDelete: (id: string) => void;
  onDragEnd: (event: DragEndEvent) => void;
}

export default function SortableLinkGroup({ items, isAdmin, onEdit, onDelete, onDragEnd }: SortableLinkGroupProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={items.map((l) => l.id)} strategy={rectSortingStrategy}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {items.map((link) => (
            <SortableLinkCard
              key={link.id}
              link={link}
              isAdmin={isAdmin}
              isReordering
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}
