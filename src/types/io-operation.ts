/**
 * Опис операції введення-виведення для процесу
 */
export interface IOOperation {
  type: "r" | "w";
  sector: number;
}
