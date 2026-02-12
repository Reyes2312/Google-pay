import * as FileSystem from "expo-file-system/legacy";
import { supabase } from "./supabase";

export const uploadImageToSupabase = async (
  imageUri,
  productId,
  imageIndex,
) => {
  try {
    const base64 = await FileSystem.readAsStringAsync(imageUri, {
      encoding: FileSystem.EncodingType.Base64,
    });

    const fileName = `product_${productId}_${Date.now()}_${imageIndex}.jpg`;
    const filePath = `product-images/${fileName}`;

    const binaryString = atob(base64);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }

    const { data, error } = await supabase.storage
      .from("products")
      .upload(filePath, bytes, {
        contentType: "image/jpeg",
        upsert: true,
      });

    if (error) {
      console.error("Error subiendo imagen:", error);
      return null;
    }

    const { data: urlData } = supabase.storage
      .from("products")
      .getPublicUrl(filePath);

    return urlData.publicUrl;
  } catch (error) {
    console.error("Error procesando imagen:", error);
    return null;
  }
};

export const deleteImageFromSupabase = async (imageUrl) => {
  try {
    const urlParts = imageUrl.split("/");
    const fileName = urlParts[urlParts.length - 1];
    const filePath = `product-images/${fileName}`;

    const { error } = await supabase.storage
      .from("products")
      .remove([filePath]);

    if (error) {
      console.error("Error eliminando imagen:", error);
      return false;
    }

    return true;
  } catch (error) {
    console.error("Error eliminando imagen:", error);
    return false;
  }
};

export const processImages = async (images, productId) => {
  const imageUrls = [];

  for (let i = 0; i < images.length; i++) {
    const image = images[i];

    if (image.startsWith("http")) {
      imageUrls.push(image);
    } else {
      const imageUrl = await uploadImageToSupabase(image, productId, i);
      if (imageUrl) {
        imageUrls.push(imageUrl);
      }
    }
  }

  return imageUrls;
};
