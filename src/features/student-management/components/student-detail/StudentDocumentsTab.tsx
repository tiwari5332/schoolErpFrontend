import React, { useState, useEffect, useRef } from 'react';
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FileText, FileImage, Download, Upload, Trash2, CheckCircle2, Loader2 } from "lucide-react";
import studentService from '@/api/services/studentService';
import { usePermission } from '@/shared/hooks/usePermission';
import { toast } from '@/components/ui/Toast';

interface DocItem {
  id: string;
  name: string;
  type: string;
  url?: string;
  uploadedAt?: string;
}

interface StudentDocumentsTabProps {
  studentId: string;
  initialDocuments?: DocItem[];
  onDocumentsChanged?: () => void;
}

export function StudentDocumentsTab({ studentId, initialDocuments, onDocumentsChanged }: StudentDocumentsTabProps) {
  const { can } = usePermission();
  const canEditStudent = can('students.update');
  const [loadedStudentId, setLoadedStudentId] = useState('');
  const [fetchedDocs, setFetchedDocs] = useState<DocItem[]>([]);
  const [localOverrides, setLocalOverrides] = useState<{ studentId: string; items: DocItem[] } | null>(null);
  const documents =
    localOverrides && localOverrides.studentId === studentId
      ? localOverrides.items
      : initialDocuments !== undefined
      ? initialDocuments
      : fetchedDocs;
  const isLoading = Boolean(studentId && initialDocuments === undefined && loadedStudentId !== studentId);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!studentId || initialDocuments !== undefined) return;
    let cancelled = false;
    studentService
      .getStudentById(studentId)
      .then((res) => {
        if (!cancelled) setFetchedDocs(Array.isArray(res?.documents) ? res.documents : []);
      })
      .catch(() => {
        if (!cancelled) setFetchedDocs([]);
      })
      .finally(() => {
        if (!cancelled) setLoadedStudentId(studentId);
      });
    return () => {
      cancelled = true;
    };
  }, [studentId, initialDocuments]);

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setIsUploading(true);
      const fileData = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
      });
      const uploaded = await studentService.uploadDocument(
        studentId,
        file.name,
        file.type || 'application/pdf',
        fileData,
        file.size,
      );
      setLocalOverrides({ studentId, items: [...documents, uploaded] });
      onDocumentsChanged?.();
      toast.success(`Uploaded "${file.name}"`);
    } catch (err: any) {
      toast.error(err?.message || 'Document upload failed.');
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const handleDownload = async (doc: DocItem) => {
    try {
      await studentService.downloadDocument(studentId, doc.id, doc.name || 'document');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to download document.');
    }
  };

  const handleDelete = async (docId: string) => {
    try {
      await studentService.deleteDocument(studentId, docId);
      setLocalOverrides({ studentId, items: documents.filter((d) => d.id !== docId) });
      onDocumentsChanged?.();
      toast.success('Document removed.');
    } catch {
      toast.error('Failed to delete document.');
    }
  };

  const getFileIcon = (type: string) => {
    if (String(type).includes('image')) return <FileImage className="h-8 w-8 text-cyan-500" />;
    return <FileText className="h-8 w-8 text-rose-500" />;
  };

  return (
    <div className="space-y-6">
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        onChange={handleFileSelected}
      />

      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-xl font-bold text-slate-800">Document Vault</h3>
          <p className="text-sm text-slate-500">Manage securely stored documents and KYC files</p>
        </div>
        {canEditStudent && (
          <Button
            disabled={isUploading}
            onClick={() => fileInputRef.current?.click()}
            className="gap-2 gradient-indigo text-white shadow-colored-indigo hover:scale-[1.02] transition-all"
          >
            {isUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            Upload Document
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="p-8 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading student documents...
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {documents.map((doc) => (
            <Card key={doc.id} className="border-slate-200 shadow-sm hover-lift group">
              <CardContent className="p-5 flex flex-col h-full justify-between">
                <div>
                  <div className="flex justify-between items-start mb-4">
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                      {getFileIcon(doc.type)}
                    </div>
                    <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 text-xs flex items-center gap-1">
                      <CheckCircle2 className="h-3 w-3" /> Stored
                    </Badge>
                  </div>

                  <h4 className="font-semibold text-slate-800 line-clamp-1 mb-1" title={doc.name}>
                    {doc.name}
                  </h4>
                  <div className="flex items-center text-xs text-slate-500 gap-2 mb-4">
                    <span>{doc.type || 'PDF'}</span>
                    <span>•</span>
                    <span>{doc.uploadedAt ? new Date(doc.uploadedAt).toLocaleDateString() : '—'}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-4 border-t border-slate-100 mt-auto">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleDownload(doc)}
                    className="flex-1 text-xs border-slate-200 hover:bg-slate-50 hover:text-indigo-600"
                  >
                    <Download className="h-3 w-3 mr-1.5" />
                    Download
                  </Button>
                  {canEditStudent && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDelete(doc.id)}
                      className="h-8 w-8 p-0 text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}

          {canEditStudent && (
            <Card
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-slate-200 shadow-none hover:border-indigo-300 hover:bg-indigo-50/50 transition-all cursor-pointer flex flex-col items-center justify-center min-h-[200px]"
            >
              <CardContent className="p-6 flex flex-col items-center text-center space-y-2">
                <div className="h-11 w-11 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600">
                  <Upload className="h-5 w-5" />
                </div>
                <p className="text-sm font-semibold text-slate-700">Click to Upload Certificate</p>
                <p className="text-xs text-slate-400">Transfer Certificate, Birth Certificate, Aadhaar</p>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
