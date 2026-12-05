"use server"

import { revalidatePath } from "next/cache"
import { requirePermission } from "@/lib/admin-auth"
import {
  createDownloadDocument,
  deleteDownloadCategory,
  deleteDownloadClass,
  deleteDownloadDocument,
  saveDownloadCategory,
  saveDownloadClass,
  setDownloadCategoryActive,
  setDownloadClassActive,
  setDownloadDocumentStatus,
  updateDownloadDocument,
} from "@/lib/downloads/service"
import type {
  DownloadCategoryInput,
  DownloadClassInput,
  DownloadDocumentInput,
  DownloadStatus,
} from "@/lib/downloads/types"

function revalidateDownloads() {
  revalidatePath("/downloads")
  revalidatePath("/admin/downloads")
}

export async function createDownloadDocumentAction(input: DownloadDocumentInput) {
  await requirePermission("content")
  await createDownloadDocument(input)
  revalidateDownloads()
}

export async function updateDownloadDocumentAction(
  id: string,
  input: DownloadDocumentInput
) {
  await requirePermission("content")
  await updateDownloadDocument(id, input)
  revalidateDownloads()
}

export async function setDownloadDocumentStatusAction(
  id: string,
  status: DownloadStatus
) {
  await requirePermission("content")
  await setDownloadDocumentStatus(id, status)
  revalidateDownloads()
}

export async function deleteDownloadDocumentAction(id: string) {
  await requirePermission("content")
  await deleteDownloadDocument(id)
  revalidateDownloads()
}

export async function saveDownloadCategoryAction(
  input: DownloadCategoryInput,
  id?: string
) {
  await requirePermission("content")
  await saveDownloadCategory(input, id)
  revalidateDownloads()
}

export async function setDownloadCategoryActiveAction(id: string, isActive: boolean) {
  await requirePermission("content")
  await setDownloadCategoryActive(id, isActive)
  revalidateDownloads()
}

export async function deleteDownloadCategoryAction(id: string) {
  await requirePermission("content")
  await deleteDownloadCategory(id)
  revalidateDownloads()
}

export async function saveDownloadClassAction(input: DownloadClassInput, id?: string) {
  await requirePermission("content")
  await saveDownloadClass(input, id)
  revalidateDownloads()
}

export async function setDownloadClassActiveAction(id: string, isActive: boolean) {
  await requirePermission("content")
  await setDownloadClassActive(id, isActive)
  revalidateDownloads()
}

export async function deleteDownloadClassAction(id: string) {
  await requirePermission("content")
  await deleteDownloadClass(id)
  revalidateDownloads()
}
