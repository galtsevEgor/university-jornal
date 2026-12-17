import { IsArray, IsBoolean, IsOptional, IsString } from 'class-validator';

export class UpdateLessonDto {
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  subjectInstancesEven?: string[];

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  subjectInstancesOdd?: string[];

  @IsBoolean()
  @IsOptional()
  isPermanent?: boolean;
}
