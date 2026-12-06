import { defineWidgetConfig } from "@medusajs/admin-sdk";
import {
  Button,
  Container,
  Heading,
  Input,
  Label,
  Switch,
  Text,
} from "@medusajs/ui";
import { useEffect, useMemo, useState } from "react";

type ProductWidgetData = {
  id: string;
  title?: string;
  metadata?: Record<string, unknown> | null;
};

type WidgetProps = {
  data?: ProductWidgetData;
};

type SaveResponse = {
  replaced_product_ids?: string[];
};

type UploadResponse = {
  image?: {
    url?: string;
  };
  message?: string;
};

type HeroSettings = {
  enabled: boolean;
  slot: string;
  color: string;
};

const HERO_COLORS = ["#F8D94E", "#C9B79D", "#8FA69D"];
const HERO_IMAGE_MAX_BYTES = 8 * 1024 * 1024;
const HERO_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

const isEnabled = (value: unknown) => value === true || value === "true";

const getSlot = (value: unknown) => {
  const slot = Number(value);

  if (!Number.isInteger(slot) || slot < 1 || slot > 3) {
    return "1";
  }

  return String(slot);
};

const getColor = (value: unknown, slot: string) => {
  if (typeof value === "string" && /^#[0-9A-Fa-f]{6}$/.test(value)) {
    return value;
  }

  return HERO_COLORS[Number(slot) - 1] || HERO_COLORS[0];
};

const getImageUrl = (value: unknown) =>
  typeof value === "string" ? value.trim() : "";

const ProductFeaturedHeroWidget = ({ data }: WidgetProps) => {
  const metadata = useMemo(() => data?.metadata || {}, [data?.metadata]);
  const initialSlot = getSlot(metadata.featured_hero_slot);
  const [enabled, setEnabled] = useState(
    isEnabled(metadata.featured_hero_enabled),
  );
  const [slot, setSlot] = useState(initialSlot);
  const [color, setColor] = useState(
    getColor(metadata.featured_hero_color, initialSlot),
  );
  const [savedEnabled, setSavedEnabled] = useState(enabled);
  const [savedSlot, setSavedSlot] = useState(slot);
  const [savedColor, setSavedColor] = useState(color);
  const [imageUrl, setImageUrl] = useState(
    getImageUrl(metadata.featured_hero_image_url),
  );
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [message, setMessage] = useState("");

  const hasUnsavedChanges =
    enabled !== savedEnabled || slot !== savedSlot || color !== savedColor;
  const isColorValid = /^#[0-9A-Fa-f]{6}$/.test(color);

  useEffect(() => {
    const nextSlot = getSlot(metadata.featured_hero_slot);

    setEnabled(isEnabled(metadata.featured_hero_enabled));
    setSlot(nextSlot);
    setColor(getColor(metadata.featured_hero_color, nextSlot));
    setSavedEnabled(isEnabled(metadata.featured_hero_enabled));
    setSavedSlot(nextSlot);
    setSavedColor(getColor(metadata.featured_hero_color, nextSlot));
    setImageUrl(getImageUrl(metadata.featured_hero_image_url));
    setMessage("");
  }, [metadata]);

  if (!data?.id) {
    return null;
  }

  const saveSettings = async (
    nextSettings: HeroSettings,
    rollbackEnabled?: boolean,
  ) => {
    if (!/^#[0-9A-Fa-f]{6}$/.test(nextSettings.color)) {
      setMessage("色碼格式不正確，請輸入六位十六進位色碼。");
      return false;
    }

    setIsSaving(true);
    setMessage("");

    try {
      const response = await fetch(`/admin/featured-hero/products/${data.id}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          enabled: nextSettings.enabled,
          slot: Number(nextSettings.slot),
          color: nextSettings.color,
        }),
      });

      if (!response.ok) {
        throw new Error("Request failed");
      }

      const payload = (await response.json()) as SaveResponse;

      setEnabled(nextSettings.enabled);
      setSlot(nextSettings.slot);
      setColor(nextSettings.color);
      setSavedEnabled(nextSettings.enabled);
      setSavedSlot(nextSettings.slot);
      setSavedColor(nextSettings.color);
      setMessage(
        payload.replaced_product_ids?.length
          ? "已儲存，並取代同一輪播順序原本的精選商品。"
          : "已儲存首頁精選橫幅設定。重新整理首頁即可看到最新結果。",
      );
      return true;
    } catch {
      if (rollbackEnabled !== undefined) {
        setEnabled(rollbackEnabled);
      }
      setMessage("儲存失敗，請稍後再試。");
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const uploadHeroImage = async (file: File) => {
    if (!HERO_IMAGE_TYPES.has(file.type)) {
      setMessage("輪播圖片只接受 JPG、PNG 或 WebP。");
      return;
    }

    if (file.size > HERO_IMAGE_MAX_BYTES) {
      setMessage("輪播圖片必須小於 8MB。");
      return;
    }

    setIsUploading(true);
    setMessage("");

    try {
      const response = await fetch(
        `/admin/featured-hero/products/${data.id}/image`,
        {
          method: "POST",
          headers: {
            "Content-Type": file.type,
          },
          body: file,
        },
      );
      const payload = (await response
        .json()
        .catch(() => null)) as UploadResponse | null;

      if (!response.ok || !payload?.image?.url) {
        throw new Error(payload?.message || "輪播圖片上傳失敗。");
      }

      setImageUrl(payload.image.url);
      setMessage("輪播圖片已上傳至圖床並綁定此商品。");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "輪播圖片上傳失敗。");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between gap-x-4 px-6 py-4">
        <div>
          <Heading level="h2">首頁精選橫幅</Heading>
          <Text className="text-ui-fg-subtle">
            開關會立即儲存；調整輪播順序或色碼後，請按下「儲存設定」。
          </Text>
        </div>
        <Switch
          aria-label="在首頁精選輪播中顯示"
          checked={enabled}
          disabled={isSaving || isUploading}
          onCheckedChange={(nextEnabled) => {
            if (!isColorValid) {
              setMessage("色碼格式不正確，請先修正色碼。");
              return;
            }

            const previousEnabled = enabled;
            setEnabled(nextEnabled);
            void saveSettings(
              {
                enabled: nextEnabled,
                slot,
                color,
              },
              previousEnabled,
            );
          }}
        />
      </div>

      <div className="grid gap-4 px-6 py-4">
        <div className="grid gap-2">
          <Label htmlFor="featured-hero-image">輪播圖片</Label>
          {imageUrl ? (
            <div className="aspect-[13/6] max-w-2xl overflow-hidden rounded-md border border-ui-border-base bg-ui-bg-subtle">
              <img
                src={imageUrl}
                alt="目前輪播圖片預覽"
                className="h-full w-full object-cover"
              />
            </div>
          ) : (
            <div className="flex aspect-[13/6] max-w-2xl items-center justify-center rounded-md border border-dashed border-ui-border-base bg-ui-bg-subtle">
              <Text className="text-ui-fg-subtle">尚未設定輪播圖片</Text>
            </div>
          )}
          <Input
            id="featured-hero-image"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={isSaving || isUploading}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";

              if (file) {
                void uploadHeroImage(file);
              }
            }}
          />
          <Text className="text-ui-fg-subtle">
            {isUploading
              ? "正在上傳至圖床並綁定商品。"
              : "建議使用 13:6 橫幅；JPG、PNG 或 WebP，檔案小於 8MB。上傳成功後會立即綁定，不需另按儲存設定。"}
          </Text>
        </div>

        <div className="grid gap-2">
          <Label htmlFor="featured-hero-slot">輪播順序</Label>
          <select
            id="featured-hero-slot"
            className="h-8 rounded-md border border-ui-border-base bg-ui-bg-field px-2 txt-compact-small text-ui-fg-base"
            value={slot}
            onChange={(event) => {
              const nextSlot = event.target.value;
              setMessage("");
              setSlot(nextSlot);
              setColor((currentColor) =>
                HERO_COLORS.includes(currentColor)
                  ? HERO_COLORS[Number(nextSlot) - 1]
                  : currentColor,
              );
            }}
          >
            <option value="1">第 1 張</option>
            <option value="2">第 2 張</option>
            <option value="3">第 3 張</option>
          </select>
        </div>

        <div className="grid gap-2">
          <Label htmlFor="featured-hero-color">純色圖色碼</Label>
          <div className="flex items-center gap-3">
            {HERO_COLORS.map((heroColor) => (
              <button
                key={heroColor}
                type="button"
                className={`h-8 w-8 rounded border ${
                  color === heroColor
                    ? "border-ui-fg-base"
                    : "border-ui-border-base"
                }`}
                style={{ backgroundColor: heroColor }}
                aria-label={`套用色碼 ${heroColor}`}
                onClick={() => {
                  setColor(heroColor);
                  setMessage("");
                }}
              />
            ))}
            <Input
              id="featured-hero-color"
              value={color}
              onChange={(event) => {
                setColor(event.target.value);
                setMessage("");
              }}
              placeholder="#F8D94E"
            />
          </div>
        </div>

        <Text className="text-ui-fg-subtle">
          {isSaving
            ? "正在儲存首頁精選設定。"
            : !isColorValid
              ? "色碼格式不正確，請輸入六位十六進位色碼。"
              : message
                ? message
                : hasUnsavedChanges
                  ? "尚未儲存，請按下「儲存設定」。"
                  : savedEnabled
                    ? `目前已儲存為第 ${savedSlot} 張。`
                    : "目前未加入首頁精選輪播。"}
        </Text>
      </div>

      <div className="flex justify-end px-6 py-4">
        <Button
          type="button"
          variant="primary"
          size="small"
          isLoading={isSaving}
          disabled={
            isSaving || isUploading || !hasUnsavedChanges || !isColorValid
          }
          onClick={() =>
            void saveSettings({
              enabled,
              slot,
              color,
            })
          }
        >
          儲存設定
        </Button>
      </div>
    </Container>
  );
};

export const config = defineWidgetConfig({
  zone: "product.details.after",
  id: "secondhand-product-featured-hero",
});

export default ProductFeaturedHeroWidget;
