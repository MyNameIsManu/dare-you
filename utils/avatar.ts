import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { Image } from "react-native";

import { getMyId, toError } from "./db";
import { supabase } from "./supabase";

const BUCKET = "avatars";
/** Avatars are shown at 96 px at most; 512 px stays sharp on 3x screens. */
const SIZE = 512;

/** A square in the photo's own pixels, chosen in the round crop screen. */
export type CropRect = {
  originX: number;
  originY: number;
  width: number;
  height: number;
};

/** What the crop screen needs: the photo and its size in pixels. */
export type AvatarPhoto = { uri: string; width: number; height: number };

/**
 * Let the user pick a photo from their library. No system crop step: the app
 * shows its own round one (AvatarCropper) on every platform.
 * Returns null if they cancel.
 */
export async function pickAvatarPhoto(): Promise<AvatarPhoto | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    quality: 1, // compressed once, below, after resizing
  });
  const asset = result.canceled ? undefined : result.assets?.[0];
  if (!asset) return null;
  if (asset.width && asset.height) {
    return { uri: asset.uri, width: asset.width, height: asset.height };
  }
  // Size missing (can happen on the web): measure the image
  const size = await new Promise<{ width: number; height: number }>(
    (resolve, reject) =>
      Image.getSize(
        asset.uri,
        (width, height) => resolve({ width, height }),
        reject,
      ),
  );
  return { uri: asset.uri, ...size };
}

/** Cut out the chosen square (or the centre), scale to 512 × 512, save as JPEG. */
async function toSquareJpeg(photo: AvatarPhoto, crop?: CropRect) {
  const context = ImageManipulator.manipulate(photo.uri);
  const { width, height } = photo;

  if (crop) {
    // Stay inside the photo, even after rounding
    const side = Math.min(crop.width, crop.height, width, height);
    context.crop({
      originX: Math.min(Math.max(0, crop.originX), width - side),
      originY: Math.min(Math.max(0, crop.originY), height - side),
      width: side,
      height: side,
    });
    context.resize({ width: SIZE, height: SIZE });
  } else if (width && height) {
    if (width !== height) {
      const side = Math.min(width, height);
      context.crop({
        originX: (width - side) / 2,
        originY: (height - side) / 2,
        width: side,
        height: side,
      });
    }
    context.resize({ width: SIZE, height: SIZE });
  } else {
    // Size unknown: only shrink the width and keep the aspect ratio
    context.resize({ width: SIZE, height: null });
  }

  const image = await context.renderAsync();
  return image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
}

/** Delete all files in my avatar folder except `keep`. Best effort. */
async function removeOldFiles(myId: string, keep?: string) {
  const { data } = await supabase.storage.from(BUCKET).list(myId);
  const old = (data ?? [])
    .map((file) => `${myId}/${file.name}`)
    .filter((path) => path !== keep);
  if (old.length > 0) await supabase.storage.from(BUCKET).remove(old);
}

/** Upload a picked (and cropped) photo as my avatar. Returns the new public URL. */
export async function uploadAvatar(photo: AvatarPhoto, crop?: CropRect) {
  const myId = await getMyId();
  const jpeg = await toSquareJpeg(photo, crop);
  // Read the result (file:// on mobile, blob:/data: on web) as raw bytes
  const body = await (await fetch(jpeg.uri)).arrayBuffer();

  // A new name every time, so no device keeps showing a cached old picture
  const path = `${myId}/${Date.now()}.jpg`;
  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(path, body, { contentType: "image/jpeg" });
  if (uploadError) throw new Error(uploadError.message);

  const url = supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  const { error } = await supabase
    .from("profiles")
    .update({ avatar_url: url })
    .eq("id", myId);
  if (error) throw toError(error);

  await removeOldFiles(myId, path).catch(() => {});
  return url;
}

/** Remove my avatar; everyone sees my initials again. */
export async function removeAvatar() {
  const myId = await getMyId();
  const { error } = await supabase
    .from("profiles")
    .update({ avatar_url: null })
    .eq("id", myId);
  if (error) throw toError(error);

  await removeOldFiles(myId).catch(() => {});
}
