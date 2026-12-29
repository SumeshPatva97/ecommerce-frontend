import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { describe, expect, it } from 'vitest';

import type { ProductImage } from '../types';
import { ProductGallery } from './ProductGallery';

function image(id: string, altText: string | null = null): ProductImage {
  return {
    id,
    variantId: null,
    publicId: `demo/${id}`,
    url: `https://img.test/m/${id}.jpg`,
    thumbUrl: `https://img.test/t/${id}.jpg`,
    zoomUrl: `https://img.test/z/${id}.jpg`,
    altText,
    sortOrder: 0,
  };
}

const three = [image('a'), image('b'), image('c')];

function show(images: ProductImage[] = three) {
  render(<ProductGallery images={images} productName="Meenakari Ring" />);
  return userEvent.setup();
}

const opener = (view: number) =>
  screen.getByRole('button', { name: `Open the zoom view: Meenakari Ring – view ${view}` });

type Touch = { id?: number; x: number; y: number; type?: string; primary?: boolean };

function pointer(kind: 'down' | 'move' | 'up', target: Element, touch: Touch): void {
  const init = {
    pointerId: touch.id ?? 1,
    pointerType: touch.type ?? 'touch',
    isPrimary: touch.primary ?? (touch.id ?? 1) === 1,
    clientX: touch.x,
    clientY: touch.y,
  };
  if (kind === 'down') fireEvent.pointerDown(target, init);
  else if (kind === 'move') fireEvent.pointerMove(target, init);
  else fireEvent.pointerUp(target, init);
}

/** A one-finger move from `from` to `to` on `target`. */
function swipe(target: Element, from: [number, number], to: [number, number], type = 'touch') {
  pointer('down', target, { x: from[0], y: from[1], type });
  pointer('move', target, { x: to[0], y: to[1], type });
  pointer('up', target, { x: to[0], y: to[1], type });
}

describe('ProductGallery', () => {
  it('moves between images with the left and right arrow keys while it has the focus', async () => {
    const user = show();
    opener(1).focus();

    await user.keyboard('{ArrowRight}');
    expect(opener(2)).toHaveFocus();
    expect(screen.getByText('2 / 3')).toBeInTheDocument();

    await user.keyboard('{ArrowLeft}{ArrowLeft}');
    expect(opener(3)).toBeInTheDocument();
    expect(screen.getByText('3 / 3')).toBeInTheDocument();

    // From a thumbnail too; Alt + Left stays the browser's "Back".
    screen.getByRole('button', { name: 'Show image 1 of 3' }).focus();
    await user.keyboard('{ArrowRight}');
    expect(opener(1)).toBeInTheDocument();
    await user.keyboard('{Alt>}{ArrowLeft}{/Alt}');
    expect(opener(1)).toBeInTheDocument();
  });

  it('swipes between images on a touch screen and leaves vertical moves to the page', () => {
    show();
    const stage = opener(1);

    swipe(stage, [300, 200], [180, 210]);
    expect(opener(2)).toBeInTheDocument();
    swipe(stage, [100, 200], [240, 190]);
    expect(opener(1)).toBeInTheDocument();

    // Mostly vertical (scrolling), too short, or a mouse drag: no change.
    swipe(stage, [300, 100], [240, 300]);
    swipe(stage, [300, 200], [275, 200]);
    swipe(stage, [300, 200], [100, 200], 'mouse');
    expect(opener(1)).toBeInTheDocument();

    // A cancelled pointer (the browser took over to scroll) is not a swipe.
    pointer('down', stage, { x: 300, y: 200 });
    fireEvent.pointerCancel(stage, { pointerId: 1, pointerType: 'touch', clientX: 100 });
    expect(opener(1)).toBeInTheDocument();
  });

  it('does not open the zoom view for the click a browser sends after a swipe', () => {
    show();
    swipe(opener(1), [300, 200], [150, 200]);
    fireEvent.click(opener(2));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('opens the zoom view as a labelled dialog, closes it with Escape and returns the focus', async () => {
    const user = show();
    await user.click(screen.getByRole('button', { name: 'Next image' }));
    await user.click(opener(2));

    const dialog = screen.getByRole('dialog', { name: 'Meenakari Ring – zoom view' });
    expect(within(dialog).getByRole('button', { name: 'Close zoom view' })).toHaveFocus();
    expect(within(dialog).getByText('Image 2 of 3')).toBeInTheDocument();
    expect(within(dialog).getByRole('img', { name: 'Meenakari Ring – view 2' })).toHaveAttribute(
      'src',
      'https://img.test/z/b.jpg',
    );
    expect(document.body.style.overflow).toBe('hidden');

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(opener(2)).toHaveFocus();
    expect(document.body.style.overflow).toBe('');
  });

  it('stays open under StrictMode, which runs its effect twice (found in a real browser)', async () => {
    const user = userEvent.setup();
    render(
      <StrictMode>
        <ProductGallery images={three} productName="Meenakari Ring" />
      </StrictMode>,
    );
    await user.click(opener(1));
    expect(screen.getByRole('dialog')).toHaveAttribute('open');
    expect(screen.getByRole('button', { name: 'Close zoom view' })).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(opener(1)).toHaveFocus();
  });

  it('closes with its close button and keeps the image reached inside it', async () => {
    const user = show();
    await user.click(opener(1));
    const dialog = screen.getByRole('dialog');

    await user.keyboard('{ArrowRight}{ArrowRight}');
    expect(within(dialog).getByText('Image 3 of 3')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Previous image' }));
    expect(within(dialog).getByText('Image 2 of 3')).toBeInTheDocument();

    swipe(within(dialog).getByRole('button', { name: 'Zoom in' }), [300, 200], [100, 200]);
    expect(within(dialog).getByText('Image 3 of 3')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Close zoom view' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(opener(3)).toHaveFocus();
  });

  it('zooms in and out with a click, the keyboard or a pinch', async () => {
    const user = show();
    await user.click(opener(1));
    const dialog = screen.getByRole('dialog');
    const picture = () => within(dialog).getByRole('img', { name: 'Meenakari Ring – view 1' });

    await user.click(within(dialog).getByRole('button', { name: 'Zoom in' }));
    expect(picture().style.transform).toContain('scale(2.5)');
    await user.click(within(dialog).getByRole('button', { name: 'Zoom out' }));
    expect(picture().style.transform).toContain('scale(1)');

    within(dialog).getByRole('button', { name: 'Zoom in' }).focus();
    await user.keyboard('{Enter}');
    expect(within(dialog).getByRole('button', { name: 'Zoom out' })).toHaveFocus();
    await user.keyboard('{Enter}');

    // Zoomed in, a swipe does not change the image; moving to another image starts unzoomed.
    const stage = within(dialog).getByRole('button', { name: 'Zoom in' });
    pointer('down', stage, { id: 1, x: 100, y: 200 });
    pointer('down', stage, { id: 2, x: 200, y: 200 });
    pointer('move', stage, { id: 2, x: 300, y: 200 });
    pointer('up', stage, { id: 2, x: 300, y: 200 });
    pointer('up', stage, { id: 1, x: 100, y: 200 });
    fireEvent.click(stage); // the click after a pinch is not a tap
    expect(stage).toHaveAccessibleName('Zoom out');
    expect(picture().style.transform).toContain('scale(2)');

    swipe(stage, [300, 200], [100, 200]);
    expect(within(dialog).getByText('Image 1 of 3')).toBeInTheDocument();
    await user.keyboard('{ArrowRight}');
    expect(within(dialog).getByText('Image 2 of 3')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Zoom in' })).toBeInTheDocument();
  });

  it('with a single image: no Previous / Next, the arrows do nothing, zoom still works', async () => {
    const user = show([image('solo', 'Ring, side view')]);
    const only = screen.getByRole('button', { name: 'Open the zoom view: Ring, side view' });
    expect(screen.queryByRole('button', { name: 'Next image' })).not.toBeInTheDocument();
    only.focus();
    await user.keyboard('{ArrowRight}');
    expect(only).toHaveFocus();

    await user.click(only);
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).queryByRole('button', { name: 'Next image' })).not.toBeInTheDocument();
    await user.keyboard('{ArrowRight}');
    expect(within(dialog).getByText('Image 1 of 1')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Zoom in' }));
    expect(within(dialog).getByRole('button', { name: 'Zoom out' })).toBeInTheDocument();
  });
});
