# VPS Docker 容量唯讀盤點

## 用途

在不刪除容器、映像、資料卷、版本目錄或備份的前提下，判斷 VPS 空間主要由哪一類 Docker 資料占用。

## 常用查詢

```bash
df -h /
docker system df
docker ps -a --format '{{.Names}}|{{.Image}}|{{.Status}}'
docker image ls --format '{{.Repository}}:{{.Tag}}|{{.ID}}|{{.Size}}|{{.CreatedSince}}'
docker buildx du
```

## 結果解讀

- `Build Cache` 是可重新建置的快取，不是正式容器、映像或資料卷。
- `Images` 顯示可回收不代表可以直接刪除；必須先比對所有執行中及已停止容器的映像引用，並保留正式版與回復版本。
- `Local Volumes` 可能包含資料庫及服務資料，不可因顯示可回收就直接清理。
- 專案 `releases` 與 `backups` 是回復依據，不納入一般容量清理。

## 已核准的最窄清理

確認建置快取為主要來源時，可使用：

```bash
docker builder prune --all --force
```

此指令只清理未使用且可重新建置的 Docker 建置快取。執行後仍必須重新檢查磁碟、建置快取及正式服務健康狀態。

## 不可直接採用的操作

- 不可使用會同時清理映像、容器或資料卷的廣泛清理指令。
- 不可只依 `reclaimable` 數值判斷映像安全。
- 不可刪除任何仍被執行中或已停止容器引用的映像。
- 不可把容量盤點結果當成刪除資料庫、備份或回復版本的授權。
