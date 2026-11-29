import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";

import { getMyId, toError } from "./db";
import { supabase } from "./supabase";

const BUCKET = "avatars";
/** Avatars are shown at 96 px at most; 512 px stays sharp on 3x screens. */
const SIZE = 512;

/**
 * Let the user pick a photo from their library.
 * iOS and Android show a square crop step; on web we crop to the centre later.
 * Returns null if they cancel.
 */
export async function pickAvatarPhoto() {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1, // compressed once, below, after resizing
  });
  if (result.canceled || !result.assets?.[0]) return null;
  return result.assets[0];
}

/** Square-crop from the centre, scale to 512 × 512 and save as JPEG. */
async function toSquareJpeg(photo: ImagePicker.ImagePickerAsset) {
  const context = ImageManipulator.manipulate(photo.uri);
  const { width, height } = photo;

  if (width && height) {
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

/** Upload a picked photo as my avatar. Returns the new public URL. */
export async function uploadAvatar(photo: ImagePicker.ImagePickerAsset) {
  const myId = await getMyId();
  const jpeg = await toSquareJpeg(photo);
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
