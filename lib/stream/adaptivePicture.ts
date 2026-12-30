import { LinkBudget, type Delivery } from "./linkBudget";
import { pictureCeiling } from "./video";
import { noPicture, PictureControl, type Picture, type PictureChoice } from "./pictureControl";

/** Keep the player's choice separate from the last cap acknowledged by the rig. */
export type LivePicture = Omit<Picture, "bitrate"> & {
  bitrate: (NonNullable<Picture["bitrate"]> & { selectedKbps: number }) | null;
};
export const initialPicture: LivePicture = { ...noPicture, bitrate: null };

/** Budget changes use the same sequenced queue as user changes. Never write them to preferences. */
export class AdaptivePicture {
  private readonly budget = new LinkBudget();
  private readonly control: PictureControl;
  private selected: number | undefined;
  private picture = initialPicture;
  private retryAt = 0;

  constructor(send: (data: ArrayBuffer) => void, onChange: (p: LivePicture) => void, saved: () => PictureChoice) {
    let restored: PictureChoice | undefined;
    this.control = new PictureControl(
      send,
      (p) => {
        if (p.bitrate && !restored) {
          restored = saved();
          this.selected ??= restored.bitrateKbps;
        }
        if (this.picture.changing.includes("bitrateKbps") && !p.changing.includes("bitrateKbps") && p.notice) {
          this.retryAt = Date.now() + 30_000;
        }
        const bitrate = p.bitrate && { ...p.bitrate, selectedKbps: this.selected ?? 0 };
        this.picture = { ...p, bitrate };
        onChange(this.picture);
      },
      () => this.bounded(restored ?? saved()),
    );
  }

  receive(data: ArrayBuffer) {
    return this.control.receive(data);
  }

  close() {
    this.control.close();
  }

  request(choice: Partial<PictureChoice>) {
    if (choice.bitrateKbps !== undefined) {
      this.selected = choice.bitrateKbps;
      this.retryAt = 0;
    }
    this.control.request(this.bounded(choice));
  }

  private bounded<T extends Partial<PictureChoice>>(choice: T): T {
    const b = this.picture.bitrate;
    if (!b || choice.bitrateKbps === undefined) return choice;
    this.selected ??= choice.bitrateKbps;
    return { ...choice, bitrateKbps: this.budget.limit(this.selected, b.minKbps, this.most(b.maxKbps)) };
  }

  /** A bitrate picked by hand counts as it is; an automatic one stops at what the picture is worth. */
  private most(maxKbps: number) {
    return this.selected ? maxKbps : Math.min(maxKbps, pictureCeiling(this.picture.size, this.picture.fps));
  }

  lighten(kbps: number) {
    this.budget.lighten(kbps);
    this.adjust();
  }

  shareLine(share: { capKbps: number; version: number } | null) {
    this.budget.shareLine(share);
    this.adjust();
  }

  observe(sample: Delivery) {
    const { bitrate: b, fps, changing } = this.picture;
    if (!b || changing.length || Date.now() < this.retryAt) return;
    this.budget.observe(sample, b.limitKbps || b.maxKbps, b.minKbps, this.most(b.maxKbps), fps || 60);
    this.adjust();
  }

  private adjust() {
    const { bitrate: b, changing } = this.picture;
    if (!b || changing.length || Date.now() < this.retryAt) return;
    const bitrateKbps = this.budget.limit(this.selected ?? 0, b.minKbps, this.most(b.maxKbps));
    if (bitrateKbps !== b.limitKbps) this.control.request({ bitrateKbps });
  }
}
